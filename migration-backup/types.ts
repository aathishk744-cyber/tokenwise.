/**
 * Shared types for the cost engine.
 * Prices are USD. Token counts are raw tokens, not thousands or millions.
 */

/** USD charged per 1,000,000 tokens. */
export type UsdPerMillionTokens = number;

/**
 * One month of LLM usage. Ratios are fractions from 0 to 1, not percents.
 * Routing, caching, and batching describe the workload. They change the
 * bill only when the matching strategy is turned on in a cost scenario.
 */
export interface WorkloadInput {
  requestsPerMonth: number;
  averageInputTokensPerRequest: number;
  averageOutputTokensPerRequest: number;
  /**
   * Share of each request's input tokens that can be served as a prompt-cache
   * read (repeated prefix). The rest is billed as fresh input.
   */
  cacheableInputRatio: number;
  /** Share of requests that can go through a batch API. */
  batchableRequestRatio: number;
  /**
   * Share of requests that are simple enough to send to a cheaper model
   * when model routing is enabled.
   */
  routableRequestRatio: number;
}

export interface ModelRates {
  inputPerMillion: UsdPerMillionTokens;
  outputPerMillion: UsdPerMillionTokens;
  /** Rate for input tokens read from a prompt cache. */
  cacheReadPerMillion: UsdPerMillionTokens;
  batchInputPerMillion: UsdPerMillionTokens;
  batchOutputPerMillion: UsdPerMillionTokens;
  /** Cache-read rate used when the request is also batched. */
  batchCacheReadPerMillion: UsdPerMillionTokens;
}

/**
 * A priced model. `pricingStatus` is always "illustrative" until a catalog
 * entry is replaced with rates checked against an official price page.
 */
export interface ModelDefinition {
  id: string;
  displayName: string;
  /**
   * Higher means more capable. A downgrade moves to the next lower rank,
   * not automatically to the cheapest model.
   */
  qualityRank: number;
  pricingStatus: "illustrative";
  rates: ModelRates;
  /** Why these numbers must not be treated as live vendor prices. */
  sourceNote: string;
}

/**
 * How to price a workload.
 * Routing is on only when `routeModelId` is set and differs from the primary.
 * Downgrade is expressed by choosing a cheaper `primaryModelId`.
 */
export interface CostScenario {
  primaryModelId: string;
  routeModelId: string | null;
  usePromptCaching: boolean;
  useBatchProcessing: boolean;
}

export type CostSliceLabel =
  | "primary-standard"
  | "primary-batch"
  | "routed-standard"
  | "routed-batch";

/**
 * One mutually exclusive piece of the month. A request lands in exactly
 * one slice, so slice costs are added, never discounted a second time.
 */
export interface TokenCostSlice {
  label: CostSliceLabel;
  modelId: string;
  requests: number;
  freshInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  freshInputCostUsd: number;
  cacheReadCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
}

export interface CostBreakdown {
  currency: "USD";
  pricingStatus: "illustrative";
  primaryModelId: string;
  routeModelId: string | null;
  promptCaching: boolean;
  batchProcessing: boolean;
  modelRouting: boolean;
  requestsPerMonth: number;
  freshInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  /** Fresh input billed at the standard or batch input rate. Rounded to cents. */
  monthlyFreshInputCostUsd: number;
  /** Cache-read input billed at the cache rate. Rounded to cents. */
  monthlyCacheReadCostUsd: number;
  /**
   * All input-side spend: fresh input plus cache reads.
   * Cache reads are not listed again as a separate discount.
   */
  monthlyInputCostUsd: number;
  monthlyOutputCostUsd: number;
  /** Sum of the rounded fresh, cache-read, and output lines. */
  monthlyTotalCostUsd: number;
  slices: TokenCostSlice[];
}

export type StrategyId =
  | "model-downgrade"
  | "prompt-caching"
  | "batch-processing"
  | "model-routing";

export interface Recommendation {
  id: StrategyId;
  title: string;
  applicable: boolean;
  /** Model this strategy would introduce, when it changes the model. */
  targetModelId: string | null;
  summary: string;
  /**
   * Savings against the baseline if this were the only change.
   * Do not add standalone savings across strategies. The same tokens
   * would be counted in more than one strategy.
   */
  standaloneMonthlySavingsUsd: number;
  /**
   * Extra savings after earlier strategies in the attribution order
   * (downgrade, routing, caching, batch). These increments are built
   * so they sum to the combined monthly savings.
   */
  incrementalMonthlySavingsUsd: number;
}

export interface RecommendationReport {
  currency: "USD";
  pricingStatus: "illustrative";
  pricingDisclaimer: string;
  baseline: CostBreakdown;
  /** Single scenario with every applicable strategy turned on together. */
  optimized: CostBreakdown;
  /**
   * Baseline total minus the combined scenario total.
   * This is the savings figure to display. It is not the sum of
   * standalone strategy savings.
   */
  combinedMonthlySavingsUsd: number;
  attributionOrder: readonly StrategyId[];
  currentModelId: string;
  downgradeModelId: string | null;
  routeModelId: string | null;
  recommendations: Recommendation[];
}
