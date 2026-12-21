
import {
  MODEL_CATALOG,
  PRICING_DISCLAIMER,
  getModel,
} from "./catalog.js";

import {
  calculateMonthlyCost,
  roundUsd,
} from "./calculate.js";

function scenarioFor(primaryModelId, overrides = {}) {
  return {
    primaryModelId,
    usePromptCaching: false,
    useBatchProcessing: false,
    useCommittedCapacity: false,
    ...overrides,
  };
}

function costOf(result) {
  return result.finalMonthlyCostUsd;
}

function calculateScenarioCost(workload, scenario) {
  return costOf(calculateMonthlyCost(workload, scenario));
}

export function recommendOptimizations(workload, primaryModelId) {
  const primary = getModel(primaryModelId);
  const minimumQualityRank = workload.minimumQualityRank ?? 0;

  if (
    typeof minimumQualityRank !== "number" ||
    !Number.isFinite(minimumQualityRank) ||
    minimumQualityRank < 0
  ) {
    throw new RangeError("minimumQualityRank must be a finite non-negative number.");
  }

  if (primary.qualityRank < minimumQualityRank) {
    throw new Error(
      "The selected model does not meet the minimum quality requirement."
    );
  }

  const baselineScenario = scenarioFor(primaryModelId);
  const baseline = calculateMonthlyCost(workload, baselineScenario);

  const eligibleModels = MODEL_CATALOG.filter(
    (model) => model.qualityRank >= minimumQualityRank
  );

  // Committed capacity is considered only when the workload
  // explicitly confirms eligibility.
  const capacityOptions =
    workload.committedCapacityEligible === true
      ? [false, true]
      : [false];

  const candidates = [];

  for (const model of eligibleModels) {
    const cachingOptions =
      model.supportsCaching &&
      (workload.cacheableInputRatio ?? 0) > 0
        ? [false, true]
        : [false];

    const batchOptions =
      model.supportsBatch &&
      (workload.batchableRequestRatio ?? 0) > 0
        ? [false, true]
        : [false];

    for (const usePromptCaching of cachingOptions) {
      for (const useBatchProcessing of batchOptions) {
        for (const useCommittedCapacity of capacityOptions) {
          const scenario = scenarioFor(model.id, {
            usePromptCaching,
            useBatchProcessing,
            useCommittedCapacity,
          });

          const result = calculateMonthlyCost(workload, scenario);

          candidates.push({
            model,
            scenario,
            result,
            cost: costOf(result),
          });
        }
      }
    }
  }

  candidates.sort((a, b) => {
    if (Math.abs(a.cost - b.cost) > 0.005) {
      return a.cost - b.cost;
    }

    const aComplexity =
      Number(a.scenario.usePromptCaching) +
      Number(a.scenario.useBatchProcessing) +
      Number(a.scenario.useCommittedCapacity);

    const bComplexity =
      Number(b.scenario.usePromptCaching) +
      Number(b.scenario.useBatchProcessing) +
      Number(b.scenario.useCommittedCapacity);

    return aComplexity - bComplexity;
  });

  const best = candidates[0];

  if (!best) {
    throw new Error("No eligible optimization scenario could be calculated.");
  }

  const optimized = best.result;
  const appliedScenario = best.scenario;

  const combinedMonthlySavingsUsd = roundUsd(
    costOf(baseline) - costOf(optimized)
  );

  const recommendations = [];

  // Model downgrade recommendation
  if (best.model.id !== primaryModelId) {
    const withoutModelChange = calculateScenarioCost(
      workload,
      scenarioFor(primaryModelId, {
        usePromptCaching: appliedScenario.usePromptCaching,
        useBatchProcessing: appliedScenario.useBatchProcessing,
        useCommittedCapacity: appliedScenario.useCommittedCapacity,
      })
    );

    const standaloneCost = calculateScenarioCost(
      workload,
      scenarioFor(best.model.id)
    );

    recommendations.push({
      id: "model-downgrade",
      title: `Consider ${best.model.displayName}`,
      summary:
        `Switch from ${primary.displayName} to ${best.model.displayName} while maintaining the minimum quality requirement.`,
      applicable: true,
      targetModelId: best.model.id,
      standaloneMonthlySavingsUsd: roundUsd(
        costOf(baseline) - standaloneCost
      ),
      incrementalMonthlySavingsUsd: roundUsd(
        withoutModelChange - costOf(optimized)
      ),
    });
  }

  // Prompt caching recommendation
  if (appliedScenario.usePromptCaching) {
    const withoutCaching = calculateScenarioCost(
      workload,
      scenarioFor(best.model.id, {
        useBatchProcessing: appliedScenario.useBatchProcessing,
        useCommittedCapacity: appliedScenario.useCommittedCapacity,
      })
    );

    const standaloneCost = calculateScenarioCost(
      workload,
      scenarioFor(primaryModelId, {
        usePromptCaching: true,
      })
    );

    recommendations.push({
      id: "prompt-caching",
      title: "Enable prompt caching",
      summary:
        "Reuse eligible input tokens using the illustrative cache-read pricing assumption. Cache-write costs are not included.",
      applicable: true,
      targetModelId: null,
      standaloneMonthlySavingsUsd: roundUsd(
        costOf(baseline) - standaloneCost
      ),
      incrementalMonthlySavingsUsd: roundUsd(
        withoutCaching - costOf(optimized)
      ),
    });
  }

  // Batch processing recommendation
  if (appliedScenario.useBatchProcessing) {
    const withoutBatch = calculateScenarioCost(
      workload,
      scenarioFor(best.model.id, {
        usePromptCaching: appliedScenario.usePromptCaching,
        useCommittedCapacity: appliedScenario.useCommittedCapacity,
      })
    );

    const standaloneCost = calculateScenarioCost(
      workload,
      scenarioFor(primaryModelId, {
        useBatchProcessing: true,
      })
    );

    recommendations.push({
      id: "batch-processing",
      title: "Use batch processing",
      summary:
        "Move eligible requests to the illustrative batch pricing tier.",
      applicable: true,
      targetModelId: null,
      standaloneMonthlySavingsUsd: roundUsd(
        costOf(baseline) - standaloneCost
      ),
      incrementalMonthlySavingsUsd: roundUsd(
        withoutBatch - costOf(optimized)
      ),
    });
  }

  // Committed capacity recommendation
  if (appliedScenario.useCommittedCapacity) {
    const withoutCapacity = calculateScenarioCost(
      workload,
      scenarioFor(best.model.id, {
        usePromptCaching: appliedScenario.usePromptCaching,
        useBatchProcessing: appliedScenario.useBatchProcessing,
      })
    );

    recommendations.push({
      id: "committed-capacity",
      title: "Evaluate committed capacity",
      summary:
        "Estimate a 20% discount under an illustrative committed-capacity assumption. Actual eligibility and discounts depend on provider contracts.",
      applicable: true,
      targetModelId: null,
      standaloneMonthlySavingsUsd: roundUsd(
        baseline.monthlyTotalCostUsd * 0.2
      ),
      incrementalMonthlySavingsUsd: roundUsd(
        withoutCapacity - costOf(optimized)
      ),
    });
  }

  // Top three model-only alternatives.
  const topModelOptions = eligibleModels
    .filter((model) => model.id !== primaryModelId)
    .map((model) => {
      const result = calculateMonthlyCost(
        workload,
        scenarioFor(model.id)
      );

      return {
        modelId: model.id,
        provider: model.provider,
        displayName: model.displayName,
        monthlyCostUsd: costOf(result),
        monthlySavingsUsd: roundUsd(
          costOf(baseline) - costOf(result)
        ),
        pricingStatus: model.pricingStatus,
      };
    })
    .sort((a, b) => a.monthlyCostUsd - b.monthlyCostUsd)
    .slice(0, 3);

  const usedModels = [primary, best.model];

  const pricingStatus = usedModels.some(
    (model) => model.pricingStatus === "illustrative"
  )
    ? "illustrative"
    : "verified";

  return {
    currency: "USD",
    pricingStatus,
    pricingDisclaimer: PRICING_DISCLAIMER,

    baseline,
    optimized,

    combinedMonthlySavingsUsd,

    currentModelId: primaryModelId,
    recommendedModelId: best.model.id,

    downgradeModelId:
      best.model.id !== primaryModelId ? best.model.id : null,

    recommendations,
    topModelOptions,
    appliedScenario,
  };
}
