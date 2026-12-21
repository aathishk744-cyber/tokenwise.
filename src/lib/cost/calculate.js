
import { getModel, PRICING_STATUS } from "./catalog.js";

const COMMITTED_CAPACITY_DISCOUNT = 0.2;

export function costForTokens(tokenCount, usdPerMillion) {
  assertFiniteNonNegative("tokenCount", tokenCount);
  assertFiniteNonNegative("usdPerMillion", usdPerMillion);

  const cost = (tokenCount / 1_000_000) * usdPerMillion;

  if (!Number.isFinite(cost)) {
    throw new RangeError("Calculated token cost exceeds the supported range.");
  }

  return cost;
}

export function roundUsd(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new RangeError("amount must be a finite number.");
  }

  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;

  return Object.is(rounded, -0) ? 0 : rounded;
}
function assertFiniteNonNegative(name, value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number.`);
  }
}

function assertRatio(name, value) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    throw new RangeError(`${name} must be between 0 and 1.`);
  }
}

function validateWorkload(workload) {
  if (!workload || typeof workload !== "object") {
    throw new TypeError("A valid workload object is required.");
  }

  assertFiniteNonNegative("requestsPerMonth", workload.requestsPerMonth);
  assertFiniteNonNegative(
    "averageInputTokensPerRequest",
    workload.averageInputTokensPerRequest
  );
  assertFiniteNonNegative(
    "averageOutputTokensPerRequest",
    workload.averageOutputTokensPerRequest
  );

  assertRatio("cacheableInputRatio", workload.cacheableInputRatio ?? 0);
  assertRatio("batchableRequestRatio", workload.batchableRequestRatio ?? 0);
  assertRatio("routableRequestRatio", workload.routableRequestRatio ?? 0);
}

function validateModelRates(model) {
  const rates = model.rates;

  for (const key of [
    "inputPerMillion",
    "outputPerMillion",
    "cacheReadPerMillion",
    "batchInputPerMillion",
    "batchOutputPerMillion",
    "batchCacheReadPerMillion",
  ]) {
    if (rates[key] != null) {
      assertFiniteNonNegative(`${model.id}.${key}`, rates[key]);
    }
  }

  assertFiniteNonNegative(`${model.id}.inputPerMillion`, rates.inputPerMillion);
  assertFiniteNonNegative(`${model.id}.outputPerMillion`, rates.outputPerMillion);
}

function calculateSlice({
  model,
  requests,
  batched,
  cacheRatio,
  inputTokensPerRequest,
  outputTokensPerRequest,
  label,
}) {
  validateModelRates(model);

  const rates = model.rates;

  const inputTokens = requests * inputTokensPerRequest;
  const outputTokens = requests * outputTokensPerRequest;

  assertFiniteNonNegative("calculated input tokens", inputTokens);
  assertFiniteNonNegative("calculated output tokens", outputTokens);

  const cachedInputTokens = inputTokens * cacheRatio;
  const freshInputTokens = inputTokens - cachedInputTokens;

  const inputRate =
    batched && model.supportsBatch && rates.batchInputPerMillion != null
      ? rates.batchInputPerMillion
      : rates.inputPerMillion;

  const outputRate =
    batched && model.supportsBatch && rates.batchOutputPerMillion != null
      ? rates.batchOutputPerMillion
      : rates.outputPerMillion;

  const cacheRate =
    batched &&
    model.supportsBatch &&
    rates.batchCacheReadPerMillion != null
      ? rates.batchCacheReadPerMillion
      : rates.cacheReadPerMillion ?? rates.inputPerMillion;

  const freshInputCostUsd = costForTokens(freshInputTokens, inputRate);
  const cacheReadCostUsd = costForTokens(cachedInputTokens, cacheRate);
  const outputCostUsd = costForTokens(outputTokens, outputRate);

  return {
    label,
    modelId: model.id,
    provider: model.provider,
    requests,
    batched,
    freshInputTokens,
    cachedInputTokens,
    outputTokens,
    freshInputCostUsd,
    cacheReadCostUsd,
    outputCostUsd,
    totalCostUsd:
      freshInputCostUsd + cacheReadCostUsd + outputCostUsd,
  };
}

function calculateModelCost({
  model,
  requests,
  workload,
  usePromptCaching,
  useBatchProcessing,
}) {
  const cacheRatio =
    usePromptCaching && model.supportsCaching
      ? workload.cacheableInputRatio ?? 0
      : 0;

  const batchRatio =
    useBatchProcessing && model.supportsBatch
      ? workload.batchableRequestRatio ?? 0
      : 0;

  const standardRequests = requests * (1 - batchRatio);
  const batchRequests = requests * batchRatio;

  const shared = {
    model,
    cacheRatio,
    inputTokensPerRequest: workload.averageInputTokensPerRequest,
    outputTokensPerRequest: workload.averageOutputTokensPerRequest,
  };

  const slices = [];

  if (standardRequests > 0) {
    slices.push(
      calculateSlice({
        ...shared,
        requests: standardRequests,
        batched: false,
        label: `${model.id}-standard`,
      })
    );
  }

  if (batchRequests > 0) {
    slices.push(
      calculateSlice({
        ...shared,
        requests: batchRequests,
        batched: true,
        label: `${model.id}-batch`,
      })
    );
  }

  return slices;
}

export function calculateMonthlyCost(workload, scenario) {
  validateWorkload(workload);

  if (!scenario || typeof scenario !== "object") {
    throw new TypeError("A valid pricing scenario is required.");
  }

  const primary = getModel(scenario.primaryModelId);
  const minimumQualityRank = workload.minimumQualityRank ?? 0;

  assertFiniteNonNegative("minimumQualityRank", minimumQualityRank);

  if (primary.qualityRank < minimumQualityRank) {
    throw new Error("The selected model does not meet the quality requirement.");
  }

  const routeModel = scenario.routeModelId
    ? getModel(scenario.routeModelId)
    : null;

  if (routeModel && routeModel.qualityRank < minimumQualityRank) {
    throw new Error("The routing model does not meet the quality requirement.");
  }

  const routeRatio = routeModel
    ? workload.routableRequestRatio ?? 0
    : 0;

  const routedRequests = workload.requestsPerMonth * routeRatio;
  const primaryRequests = workload.requestsPerMonth - routedRequests;

  const usePromptCaching = scenario.usePromptCaching === true;
  const useBatchProcessing = scenario.useBatchProcessing === true;

  const slices = [
    ...calculateModelCost({
      model: primary,
      requests: primaryRequests,
      workload,
      usePromptCaching,
      useBatchProcessing,
    }),
    ...(routeModel
      ? calculateModelCost({
          model: routeModel,
          requests: routedRequests,
          workload,
          usePromptCaching,
          useBatchProcessing,
        })
      : []),
  ];

  const exactFreshInput = slices.reduce(
    (sum, slice) => sum + slice.freshInputCostUsd,
    0
  );

  const exactCache = slices.reduce(
    (sum, slice) => sum + slice.cacheReadCostUsd,
    0
  );

  const exactOutput = slices.reduce(
    (sum, slice) => sum + slice.outputCostUsd,
    0
  );

  const monthlyInputCostUsd = roundUsd(exactFreshInput + exactCache);
  const monthlyOutputCostUsd = roundUsd(exactOutput);

  const monthlyTotalCostUsd = roundUsd(
    exactFreshInput + exactCache + exactOutput
  );

  const committedCapacity = scenario.useCommittedCapacity === true;

  const committedCapacityDiscountUsd = committedCapacity
    ? roundUsd(monthlyTotalCostUsd * COMMITTED_CAPACITY_DISCOUNT)
    : 0;

  const finalMonthlyCostUsd = roundUsd(
    monthlyTotalCostUsd - committedCapacityDiscountUsd
  );

  const usedModels = [primary, ...(routeModel ? [routeModel] : [])];

  return {
    currency: "USD",

    pricingStatus: usedModels.some(
      (model) => model.pricingStatus === "illustrative"
    )
      ? "illustrative"
      : PRICING_STATUS,

    primaryModelId: primary.id,
    routeModelId: routeModel?.id ?? null,

    promptCaching: usePromptCaching,
    batchProcessing: useBatchProcessing,
    modelRouting: Boolean(routeModel && routedRequests > 0),

    committedCapacity,
    committedCapacityDiscountPercent: committedCapacity
      ? COMMITTED_CAPACITY_DISCOUNT * 100
      : 0,

    requestsPerMonth: workload.requestsPerMonth,

    freshInputTokens: slices.reduce(
      (sum, slice) => sum + slice.freshInputTokens,
      0
    ),

    cachedInputTokens: slices.reduce(
      (sum, slice) => sum + slice.cachedInputTokens,
      0
    ),

    outputTokens: slices.reduce(
      (sum, slice) => sum + slice.outputTokens,
      0
    ),

    monthlyFreshInputCostUsd: roundUsd(exactFreshInput),
    monthlyCacheReadCostUsd: roundUsd(exactCache),
    monthlyInputCostUsd,
    monthlyOutputCostUsd,
    monthlyTotalCostUsd,
    committedCapacityDiscountUsd,
    finalMonthlyCostUsd,
    slices,
  };
}

export { COMMITTED_CAPACITY_DISCOUNT };
