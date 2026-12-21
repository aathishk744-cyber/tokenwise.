
import { describe, it, expect } from "vitest";

import {
  calculateMonthlyCost,
  costForTokens,
  roundUsd,
  COMMITTED_CAPACITY_DISCOUNT,
} from "../src/lib/cost/calculate.js";

import {
  getModel,
  listModels,
} from "../src/lib/cost/catalog.js";

import {
  recommendOptimizations,
} from "../src/lib/cost/recommend.js";

const flagship = getModel("openai-flagship");
const mid = getModel("openai-mid");
const small = getModel("openai-small");

function createWorkload(overrides = {}) {
  return {
    requestsPerMonth: 1000,
    averageInputTokensPerRequest: 1000,
    averageOutputTokensPerRequest: 500,
    cacheableInputRatio: 0.5,
    batchableRequestRatio: 0.5,
    routableRequestRatio: 0.25,
    minimumQualityRank: 200,
    ...overrides,
  };
}

function createScenario(overrides = {}) {
  return {
    primaryModelId: flagship.id,
    usePromptCaching: false,
    useBatchProcessing: false,
    useCommittedCapacity: false,
    ...overrides,
  };
}

describe("Cost utility functions", () => {
  it("calculates token costs correctly", () => {
    expect(costForTokens(1_000_000, 10)).toBe(10);
    expect(costForTokens(500_000, 10)).toBe(5);
  });

  it("rounds USD amounts to two decimal places", () => {
    expect(roundUsd(10.126)).toBe(10.13);
    expect(roundUsd(10.124)).toBe(10.12);
    expect(roundUsd(-0.001)).toBe(0);
  });
});

describe("Model catalog", () => {
  it("contains 18 models across six providers", () => {
    const models = listModels();
    const providers = new Set(models.map((model) => model.provider));

    expect(models).toHaveLength(18);
    expect(providers.size).toBe(6);
  });

  it("marks demo prices as illustrative", () => {
    expect(flagship.pricingStatus).toBe("illustrative");
    expect(mid.pricingStatus).toBe("illustrative");
    expect(small.pricingStatus).toBe("illustrative");
  });

  it("includes demo caching and batch assumptions", () => {
    expect(flagship.supportsCaching).toBe(true);
    expect(flagship.supportsBatch).toBe(true);
  });
});

describe("Monthly cost calculator", () => {
  it("calculates the baseline monthly cost correctly", () => {
    const workload = createWorkload();

    const result = calculateMonthlyCost(
      workload,
      createScenario()
    );

    const expectedInputCost =
      (workload.requestsPerMonth *
        workload.averageInputTokensPerRequest /
        1_000_000) *
      flagship.rates.inputPerMillion;

    const expectedOutputCost =
      (workload.requestsPerMonth *
        workload.averageOutputTokensPerRequest /
        1_000_000) *
      flagship.rates.outputPerMillion;

    expect(result.monthlyInputCostUsd).toBeCloseTo(
      expectedInputCost,
      8
    );

    expect(result.monthlyOutputCostUsd).toBeCloseTo(
      expectedOutputCost,
      8
    );

    expect(result.monthlyTotalCostUsd).toBeCloseTo(
      expectedInputCost + expectedOutputCost,
      8
    );

    expect(result.pricingStatus).toBe("illustrative");
  });

  it("applies prompt caching to eligible input tokens", () => {
    const result = calculateMonthlyCost(
      createWorkload(),
      createScenario({ usePromptCaching: true })
    );

    expect(result.cachedInputTokens).toBe(500_000);
    expect(result.freshInputTokens).toBe(500_000);
    expect(result.monthlyCacheReadCostUsd).toBeGreaterThan(0);
    expect(result.monthlyTotalCostUsd).toBeLessThan(
      calculateMonthlyCost(
        createWorkload(),
        createScenario()
      ).monthlyTotalCostUsd
    );
  });

  it("splits standard and batch requests correctly", () => {
    const result = calculateMonthlyCost(
      createWorkload(),
      createScenario({ useBatchProcessing: true })
    );

    expect(result.slices).toHaveLength(2);

    const standardSlice = result.slices.find(
      (slice) => !slice.batched
    );

    const batchSlice = result.slices.find(
      (slice) => slice.batched
    );

    expect(standardSlice.requests).toBe(500);
    expect(batchSlice.requests).toBe(500);

    expect(
      standardSlice.requests + batchSlice.requests
    ).toBe(1000);
  });

  it("combines caching and batch processing without losing tokens", () => {
    const result = calculateMonthlyCost(
      createWorkload(),
      createScenario({
        usePromptCaching: true,
        useBatchProcessing: true,
      })
    );

    expect(result.cachedInputTokens).toBe(500_000);
    expect(result.freshInputTokens).toBe(500_000);
    expect(result.outputTokens).toBe(500_000);

    expect(result.slices).toHaveLength(2);
    expect(result.monthlyTotalCostUsd).toBeGreaterThan(0);
  });

  it("applies the committed capacity discount exactly once", () => {
    const baseline = calculateMonthlyCost(
      createWorkload(),
      createScenario()
    );

    const committed = calculateMonthlyCost(
      createWorkload(),
      createScenario({ useCommittedCapacity: true })
    );

    expect(COMMITTED_CAPACITY_DISCOUNT).toBe(0.2);

    expect(committed.committedCapacityDiscountUsd).toBeCloseTo(
      baseline.monthlyTotalCostUsd * 0.2,
      2
    );

    expect(committed.finalMonthlyCostUsd).toBeCloseTo(
      baseline.monthlyTotalCostUsd * 0.8,
      2
    );
  });

  it("routes requests between two eligible models", () => {
    const result = calculateMonthlyCost(
      createWorkload(),
      createScenario({
        routeModelId: mid.id,
      })
    );

    expect(result.modelRouting).toBe(true);
    expect(result.routeModelId).toBe(mid.id);
    expect(result.requestsPerMonth).toBe(1000);

    const routedRequests = result.slices
      .filter((slice) => slice.modelId === mid.id)
      .reduce((sum, slice) => sum + slice.requests, 0);

    expect(routedRequests).toBe(250);
  });

  it("rejects a model that does not meet the quality requirement", () => {
    expect(() =>
      calculateMonthlyCost(
        createWorkload({ minimumQualityRank: 300 }),
        createScenario({ primaryModelId: small.id })
      )
    ).toThrow("The selected model does not meet the quality requirement.");
  });

  it("rejects invalid workload ratios", () => {
    expect(() =>
      calculateMonthlyCost(
        createWorkload({ cacheableInputRatio: 1.5 }),
        createScenario()
      )
    ).toThrow();
  });

  it("rejects unknown model identifiers", () => {
    expect(() =>
      calculateMonthlyCost(
        createWorkload(),
        createScenario({ primaryModelId: "unknown-model" })
      )
    ).toThrow();
  });

  it("handles a workload with zero requests", () => {
    const result = calculateMonthlyCost(
      createWorkload({ requestsPerMonth: 0 }),
      createScenario()
    );

    expect(result.monthlyTotalCostUsd).toBe(0);
    expect(result.finalMonthlyCostUsd).toBe(0);
    expect(result.slices).toHaveLength(0);
  });
});

describe("Optimization recommendations", () => {
  it("returns savings recommendations without violating quality requirements", () => {
    const workload = createWorkload({
      minimumQualityRank: 300,
    });

    const result = recommendOptimizations(
      workload,
      flagship.id
    );

    expect(result.baseline.monthlyTotalCostUsd).toBeGreaterThan(0);
    expect(result.pricingStatus).toBe("illustrative");

    if (result.downgradeModelId) {
      expect(
        getModel(result.downgradeModelId).qualityRank
      ).toBeGreaterThanOrEqual(300);
    }

    expect(result.combinedMonthlySavingsUsd).toBeGreaterThanOrEqual(0);
  });
});
