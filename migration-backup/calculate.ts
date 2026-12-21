import { getModel, PRICING_STATUS } from "./catalog";
import type {
  CostBreakdown,
  CostScenario,
  CostSliceLabel,
  ModelDefinition,
  ModelRates,
  TokenCostSlice,
  WorkloadInput,
} from "./types";

/**
 * USD for a token count at a per-million rate.
 *
 * cost = (tokenCount / 1_000_000) * usdPerMillion
 */
export function costForTokens(
  tokenCount: number,
  usdPerMillion: number,
): number {
  return (tokenCount / 1_000_000) * usdPerMillion;
}

/** Round half away from zero to the nearest cent. */
export function roundUsd(amount: number): number {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function assertFiniteNonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(
      `${name} must be a finite number greater than or equal to 0.`,
    );
  }
}

function assertRatio(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be a finite number from 0 to 1.`);
  }
}

function assertWorkload(workload: WorkloadInput): void {
  assertFiniteNonNegative("requestsPerMonth", workload.requestsPerMonth);
  assertFiniteNonNegative(
    "averageInputTokensPerRequest",
    workload.averageInputTokensPerRequest,
  );
  assertFiniteNonNegative(
    "averageOutputTokensPerRequest",
    workload.averageOutputTokensPerRequest,
  );
  assertRatio("cacheableInputRatio", workload.cacheableInputRatio);
  assertRatio("batchableRequestRatio", workload.batchableRequestRatio);
  assertRatio("routableRequestRatio", workload.routableRequestRatio);
}

interface SliceDraft {
  label: CostSliceLabel;
  model: ModelDefinition;
  requests: number;
  batched: boolean;
}

/**
 * Price one slice once.
 *
 * Input tokens split into fresh and cached. Cached tokens use the cache-read
 * rate only. Batched slices use the batch rate card only. A token that is
 * both cached and batched is charged `batchCacheReadPerMillion` and nothing
 * else — not the full input rate with a second percentage taken off.
 */
function priceSlice(
  draft: SliceDraft,
  workload: WorkloadInput,
  usePromptCaching: boolean,
): TokenCostSlice {
  const inputTokens = draft.requests * workload.averageInputTokensPerRequest;
  const outputTokens = draft.requests * workload.averageOutputTokensPerRequest;
  const cacheRatio = usePromptCaching ? workload.cacheableInputRatio : 0;
  const cachedInputTokens = inputTokens * cacheRatio;
  const freshInputTokens = inputTokens - cachedInputTokens;
  const rates: ModelRates = draft.model.rates;
  const inputRate = draft.batched
    ? rates.batchInputPerMillion
    : rates.inputPerMillion;
  const cacheRate = draft.batched
    ? rates.batchCacheReadPerMillion
    : rates.cacheReadPerMillion;
  const outputRate = draft.batched
    ? rates.batchOutputPerMillion
    : rates.outputPerMillion;

  const freshInputCostUsd = costForTokens(freshInputTokens, inputRate);
  const cacheReadCostUsd = costForTokens(cachedInputTokens, cacheRate);
  const outputCostUsd = costForTokens(outputTokens, outputRate);

  return {
    label: draft.label,
    modelId: draft.model.id,
    requests: draft.requests,
    freshInputTokens,
    cachedInputTokens,
    outputTokens,
    freshInputCostUsd,
    cacheReadCostUsd,
    outputCostUsd,
    totalCostUsd: freshInputCostUsd + cacheReadCostUsd + outputCostUsd,
  };
}

/**
 * Monthly cost for one scenario.
 *
 * Requests are partitioned, assuming the ratios are independent:
 *   routed    = requests * routable ratio, only when a different route model is set
 *   primary   = requests - routed
 *   batched   = slice requests * batchable ratio, only when batching is on
 *   standard  = slice requests - batched
 *
 * Each request is in one of at most four slices (primary/routed × standard/batch).
 * Monthly input cost is fresh input plus cache reads. Monthly output cost is
 * output tokens only. The total is those input and output costs added together.
 */
export function calculateMonthlyCost(
  workload: WorkloadInput,
  scenario: CostScenario,
): CostBreakdown {
  assertWorkload(workload);

  const primary = getModel(scenario.primaryModelId);
  const requestedRouteId = scenario.routeModelId;
  const routingActive =
    requestedRouteId !== null && requestedRouteId !== scenario.primaryModelId;
  const routeModel = routingActive ? getModel(requestedRouteId) : null;

  const routedRequests = routingActive
    ? workload.requestsPerMonth * workload.routableRequestRatio
    : 0;
  const primaryRequests = workload.requestsPerMonth - routedRequests;
  const batchShare = scenario.useBatchProcessing
    ? workload.batchableRequestRatio
    : 0;

  const drafts: SliceDraft[] = [
    {
      label: "primary-standard",
      model: primary,
      requests: primaryRequests * (1 - batchShare),
      batched: false,
    },
    {
      label: "primary-batch",
      model: primary,
      requests: primaryRequests * batchShare,
      batched: true,
    },
    {
      label: "routed-standard",
      model: routeModel ?? primary,
      requests: routedRequests * (1 - batchShare),
      batched: false,
    },
    {
      label: "routed-batch",
      model: routeModel ?? primary,
      requests: routedRequests * batchShare,
      batched: true,
    },
  ];

  const slices = drafts
    .filter((draft) => draft.requests > 0)
    .map((draft) => priceSlice(draft, workload, scenario.usePromptCaching));

  const exactFresh = slices.reduce(
    (sum, slice) => sum + slice.freshInputCostUsd,
    0,
  );
  const exactCache = slices.reduce(
    (sum, slice) => sum + slice.cacheReadCostUsd,
    0,
  );
  const exactOutput = slices.reduce(
    (sum, slice) => sum + slice.outputCostUsd,
    0,
  );

  const monthlyFreshInputCostUsd = roundUsd(exactFresh);
  const monthlyCacheReadCostUsd = roundUsd(exactCache);
  const monthlyOutputCostUsd = roundUsd(exactOutput);

  return {
    currency: "USD",
    pricingStatus: PRICING_STATUS,
    primaryModelId: primary.id,
    routeModelId: routeModel?.id ?? null,
    promptCaching: scenario.usePromptCaching,
    batchProcessing: scenario.useBatchProcessing && batchShare > 0,
    modelRouting: routingActive && routedRequests > 0,
    requestsPerMonth: workload.requestsPerMonth,
    freshInputTokens: slices.reduce(
      (sum, slice) => sum + slice.freshInputTokens,
      0,
    ),
    cachedInputTokens: slices.reduce(
      (sum, slice) => sum + slice.cachedInputTokens,
      0,
    ),
    outputTokens: slices.reduce((sum, slice) => sum + slice.outputTokens, 0),
    monthlyFreshInputCostUsd,
    monthlyCacheReadCostUsd,
    monthlyInputCostUsd: roundUsd(
      monthlyFreshInputCostUsd + monthlyCacheReadCostUsd,
    ),
    monthlyOutputCostUsd,
    monthlyTotalCostUsd: roundUsd(
      monthlyFreshInputCostUsd +
        monthlyCacheReadCostUsd +
        monthlyOutputCostUsd,
    ),
    slices,
  };
}
