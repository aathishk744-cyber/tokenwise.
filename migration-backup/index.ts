/**
 * Deterministic LLM cost engine.
 *
 * Call `calculateMonthlyCost` to price one scenario, or
 * `recommendOptimizations` to compare the current model with a combined
 * plan. Neither function imports React or Next.js.
 *
 * Catalog rates are illustrative samples. Read `PRICING_DISCLAIMER`
 * before presenting a figure as a real monthly bill.
 */

export {
  MODEL_CATALOG,
  PRICING_DISCLAIMER,
  PRICING_STATUS,
  findNextCheaperModel,
  getModel,
  listModels,
} from "./catalog";

export { calculateMonthlyCost, costForTokens, roundUsd } from "./calculate";

export { ATTRIBUTION_ORDER, recommendOptimizations } from "./recommend";

export type {
  CostBreakdown,
  CostScenario,
  CostSliceLabel,
  ModelDefinition,
  ModelRates,
  Recommendation,
  RecommendationReport,
  StrategyId,
  TokenCostSlice,
  UsdPerMillionTokens,
  WorkloadInput,
} from "./types";
