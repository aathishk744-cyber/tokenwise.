import {
  findNextCheaperModel,
  getModel,
  PRICING_DISCLAIMER,
  PRICING_STATUS,
} from "./catalog";
import { calculateMonthlyCost, roundUsd } from "./calculate";
import type {
  CostBreakdown,
  CostScenario,
  Recommendation,
  RecommendationReport,
  StrategyId,
  WorkloadInput,
} from "./types";

/**
 * Order used to attribute combined savings.
 * Earlier strategies take the first difference. Later strategies are
 * credited only with the additional drop from the scenario so far.
 * Summing the increments equals combined savings, so a token is not
 * saved twice in the headline number.
 */
export const ATTRIBUTION_ORDER: readonly StrategyId[] = [
  "model-downgrade",
  "model-routing",
  "prompt-caching",
  "batch-processing",
];

const TITLES: Record<StrategyId, string> = {
  "model-downgrade": "Model downgrade",
  "model-routing": "Model routing",
  "prompt-caching": "Prompt caching",
  "batch-processing": "Batch processing",
};

interface PlanFlags {
  downgrade: boolean;
  routing: boolean;
  caching: boolean;
  batch: boolean;
}

function scenarioFor(
  currentModelId: string,
  downgradeModelId: string | null,
  routeModelId: string | null,
  flags: PlanFlags,
): CostScenario {
  return {
    primaryModelId:
      flags.downgrade && downgradeModelId ? downgradeModelId : currentModelId,
    routeModelId: flags.routing ? routeModelId : null,
    usePromptCaching: flags.caching,
    useBatchProcessing: flags.batch,
  };
}

function totalFor(
  workload: WorkloadInput,
  currentModelId: string,
  downgradeModelId: string | null,
  routeModelId: string | null,
  flags: PlanFlags,
): number {
  return calculateMonthlyCost(
    workload,
    scenarioFor(currentModelId, downgradeModelId, routeModelId, flags),
  ).monthlyTotalCostUsd;
}

function savingsAgainstBaseline(baselineTotal: number, scenarioTotal: number): number {
  return roundUsd(Math.max(0, baselineTotal - scenarioTotal));
}

function withStrategy(flags: PlanFlags, strategy: StrategyId): PlanFlags {
  if (strategy === "model-downgrade") return { ...flags, downgrade: true };
  if (strategy === "model-routing") return { ...flags, routing: true };
  if (strategy === "prompt-caching") return { ...flags, caching: true };
  return { ...flags, batch: true };
}

/**
 * Compare the current model with no optimizations against one combined plan.
 *
 * Standalone savings answer "what if we did only this?". Incremental savings
 * answer "what does this add after the strategies ahead of it?". Display
 * `combinedMonthlySavingsUsd` as the monthly savings. Adding the four
 * standalone figures would double-count tokens that several strategies touch.
 */
export function recommendOptimizations(
  workload: WorkloadInput,
  currentModelId: string,
): RecommendationReport {
  const current = getModel(currentModelId);
  const downgrade = findNextCheaperModel(current.id);
  const none: PlanFlags = {
    downgrade: false,
    routing: false,
    caching: false,
    batch: false,
  };

  const baseline = calculateMonthlyCost(
    workload,
    scenarioFor(current.id, null, null, none),
  );

  const downgradeStandalone = downgrade
    ? savingsAgainstBaseline(
        baseline.monthlyTotalCostUsd,
        totalFor(workload, current.id, downgrade.id, null, {
          ...none,
          downgrade: true,
        }),
      )
    : 0;
  const downgradeApplies = downgradeStandalone > 0 && downgrade !== null;
  const downgradeModelId = downgradeApplies ? downgrade.id : null;

  const routeTarget = findNextCheaperModel(downgradeModelId ?? current.id);
  const routeAloneTarget = findNextCheaperModel(current.id);
  const routingStandalone =
    routeAloneTarget && workload.routableRequestRatio > 0
      ? savingsAgainstBaseline(
          baseline.monthlyTotalCostUsd,
          totalFor(workload, current.id, null, routeAloneTarget.id, {
            ...none,
            routing: true,
          }),
        )
      : 0;
  const routingApplies =
    routeTarget !== null &&
    workload.routableRequestRatio > 0 &&
    routingStandalone > 0 &&
    savingsAgainstBaseline(
      totalFor(workload, current.id, downgradeModelId, null, {
        ...none,
        downgrade: downgradeApplies,
      }),
      totalFor(workload, current.id, downgradeModelId, routeTarget.id, {
        downgrade: downgradeApplies,
        routing: true,
        caching: false,
        batch: false,
      }),
    ) > 0;
  const routeModelId = routingApplies ? routeTarget.id : null;

  const cachingStandalone =
    workload.cacheableInputRatio > 0
      ? savingsAgainstBaseline(
          baseline.monthlyTotalCostUsd,
          totalFor(workload, current.id, null, null, {
            ...none,
            caching: true,
          }),
        )
      : 0;
  const cachingApplies = cachingStandalone > 0;

  const batchStandalone =
    workload.batchableRequestRatio > 0
      ? savingsAgainstBaseline(
          baseline.monthlyTotalCostUsd,
          totalFor(workload, current.id, null, null, {
            ...none,
            batch: true,
          }),
        )
      : 0;
  const batchApplies = batchStandalone > 0;

  const enabled: Record<StrategyId, boolean> = {
    "model-downgrade": downgradeApplies,
    "model-routing": routingApplies,
    "prompt-caching": cachingApplies,
    "batch-processing": batchApplies,
  };

  const optimizedFlags: PlanFlags = {
    downgrade: downgradeApplies,
    routing: routingApplies,
    caching: cachingApplies,
    batch: batchApplies,
  };
  const optimized = calculateMonthlyCost(
    workload,
    scenarioFor(current.id, downgradeModelId, routeModelId, optimizedFlags),
  );
  const combinedMonthlySavingsUsd = savingsAgainstBaseline(
    baseline.monthlyTotalCostUsd,
    optimized.monthlyTotalCostUsd,
  );

  const incremental = attributeIncrements(
    workload,
    current.id,
    downgradeModelId,
    routeModelId,
    baseline,
    enabled,
    combinedMonthlySavingsUsd,
  );

  const recommendations: Recommendation[] = ATTRIBUTION_ORDER.map((id) => {
    const targetModelId =
      id === "model-downgrade"
        ? downgradeModelId
        : id === "model-routing"
          ? routeModelId
          : null;
    return describeRecommendation(
      id,
      workload,
      current.displayName,
      downgrade,
      routeAloneTarget,
      enabled[id],
      id === "model-downgrade"
        ? downgradeStandalone
        : id === "model-routing"
          ? routingStandalone
          : id === "prompt-caching"
            ? cachingStandalone
            : batchStandalone,
      incremental[id],
      targetModelId,
      targetModelId ? getModel(targetModelId).displayName : null,
    );
  });

  return {
    currency: "USD",
    pricingStatus: PRICING_STATUS,
    pricingDisclaimer: PRICING_DISCLAIMER,
    baseline,
    optimized,
    combinedMonthlySavingsUsd,
    attributionOrder: ATTRIBUTION_ORDER,
    currentModelId: current.id,
    downgradeModelId,
    routeModelId,
    recommendations,
  };
}

/**
 * Walk the attribution order, enabling one strategy at a time.
 * The last credited strategy absorbs any one-cent rounding gap so the
 * increments add up to `combinedMonthlySavingsUsd`.
 */
function attributeIncrements(
  workload: WorkloadInput,
  currentModelId: string,
  downgradeModelId: string | null,
  routeModelId: string | null,
  baseline: CostBreakdown,
  enabled: Record<StrategyId, boolean>,
  combinedMonthlySavingsUsd: number,
): Record<StrategyId, number> {
  const incremental = {
    "model-downgrade": 0,
    "model-routing": 0,
    "prompt-caching": 0,
    "batch-processing": 0,
  } satisfies Record<StrategyId, number>;

  let flags: PlanFlags = {
    downgrade: false,
    routing: false,
    caching: false,
    batch: false,
  };
  let runningTotal = baseline.monthlyTotalCostUsd;
  let lastCredited: StrategyId | null = null;

  for (const strategy of ATTRIBUTION_ORDER) {
    if (!enabled[strategy]) continue;
    flags = withStrategy(flags, strategy);
    const nextTotal = totalFor(
      workload,
      currentModelId,
      downgradeModelId,
      routeModelId,
      flags,
    );
    incremental[strategy] = savingsAgainstBaseline(runningTotal, nextTotal);
    runningTotal = nextTotal;
    lastCredited = strategy;
  }

  if (lastCredited) {
    const assigned = ATTRIBUTION_ORDER.reduce(
      (sum, strategy) => sum + incremental[strategy],
      0,
    );
    const drift = roundUsd(combinedMonthlySavingsUsd - assigned);
    incremental[lastCredited] = roundUsd(incremental[lastCredited] + drift);
  }

  return incremental;
}

function describeRecommendation(
  id: StrategyId,
  workload: WorkloadInput,
  currentName: string,
  downgrade: ReturnType<typeof findNextCheaperModel>,
  routeAlone: ReturnType<typeof findNextCheaperModel>,
  applicable: boolean,
  standaloneMonthlySavingsUsd: number,
  incrementalMonthlySavingsUsd: number,
  targetModelId: string | null,
  targetModelName: string | null,
): Recommendation {
  return {
    id,
    title: TITLES[id],
    applicable,
    targetModelId: applicable ? targetModelId : null,
    summary: summaryFor(
      id,
      workload,
      currentName,
      downgrade,
      routeAlone,
      applicable,
      targetModelName,
    ),
    standaloneMonthlySavingsUsd,
    incrementalMonthlySavingsUsd,
  };
}

function summaryFor(
  id: StrategyId,
  workload: WorkloadInput,
  currentName: string,
  downgrade: ReturnType<typeof findNextCheaperModel>,
  routeAlone: ReturnType<typeof findNextCheaperModel>,
  applicable: boolean,
  targetModelName: string | null,
): string {
  if (id === "model-downgrade") {
    if (!downgrade) {
      return `${currentName} is the lowest tier in the sample catalog, so there is no downgrade target.`;
    }
    if (!applicable) {
      return `Moving from ${currentName} to ${downgrade.displayName} does not reduce this workload's sample cost.`;
    }
    return `Move the full workload from ${currentName} to ${downgrade.displayName}, the next lower sample tier.`;
  }

  if (id === "model-routing") {
    if (workload.routableRequestRatio <= 0) {
      return "No requests are marked as routable, so routing does not change the bill.";
    }
    if (!routeAlone) {
      return `${currentName} has no cheaper sample model to receive routed requests.`;
    }
    if (!applicable) {
      return `Routing ${percent(workload.routableRequestRatio)} of requests to ${routeAlone.displayName} does not reduce cost further.`;
    }
    if (targetModelName && targetModelName !== routeAlone.displayName) {
      return `On its own, send ${percent(workload.routableRequestRatio)} of requests to ${routeAlone.displayName}. In the combined plan those requests go to ${targetModelName}, because the downgrade already moved the primary workload down a tier. They are priced on ${targetModelName} only.`;
    }
    return `Send ${percent(workload.routableRequestRatio)} of requests to ${targetModelName} and keep the rest on ${currentName}. Routed requests are priced only on ${targetModelName}.`;
  }

  if (id === "prompt-caching") {
    if (workload.cacheableInputRatio <= 0) {
      return "None of the input is marked cacheable, so prompt caching has no effect.";
    }
    if (!applicable) {
      return "The sample cache-read rate does not undercut the input rate for this workload.";
    }
    return `Bill ${percent(workload.cacheableInputRatio)} of input tokens at the sample cache-read rate. Output tokens stay on the normal output rate.`;
  }

  if (workload.batchableRequestRatio <= 0) {
    return "No requests are marked as batchable, so batch processing has no effect.";
  }
  if (!applicable) {
    return "The sample batch rates do not undercut standard rates for this workload.";
  }
  return `Bill ${percent(workload.batchableRequestRatio)} of requests on the sample batch rate card. Those requests are not also given a second batch percentage.`;
}

function percent(ratio: number): string {
  const value = roundUsd(ratio * 100);
  return Number.isInteger(value) ? `${value.toFixed(0)}%` : `${value}%`;
}
