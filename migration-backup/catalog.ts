import type { ModelDefinition } from "./types";

/**
 * Sample model catalog.
 *
 * Every rate in this file is illustrative. The numbers are round values
 * chosen so the engine can be developed and tested. They are not current
 * prices from OpenAI, Anthropic, Google, or any other provider.
 *
 * The sample relationships are deliberate and easy to check:
 * - cache reads cost 10% of that model's input rate
 * - batch input, output, and cache-read rates are 50% of the standard rates
 *
 * Replace `rates` with figures verified against official pricing sources
 * before using the results for a real budget. Keep `pricingStatus` as
 * "illustrative" until that verification is done.
 */
export const PRICING_STATUS = "illustrative" as const;

export const PRICING_DISCLAIMER =
  "Model rates are illustrative samples for development, not live vendor prices. Verify every rate against the provider's official pricing before relying on a monthly estimate.";

const SAMPLE_SOURCE_NOTE =
  "Illustrative sample. Not checked against an official pricing page.";

export const MODEL_CATALOG: readonly ModelDefinition[] = [
  {
    id: "illustrative-frontier",
    displayName: "Illustrative Frontier",
    qualityRank: 400,
    pricingStatus: PRICING_STATUS,
    sourceNote: SAMPLE_SOURCE_NOTE,
    rates: {
      inputPerMillion: 10,
      outputPerMillion: 30,
      cacheReadPerMillion: 1,
      batchInputPerMillion: 5,
      batchOutputPerMillion: 15,
      batchCacheReadPerMillion: 0.5,
    },
  },
  {
    id: "illustrative-general",
    displayName: "Illustrative General",
    qualityRank: 300,
    pricingStatus: PRICING_STATUS,
    sourceNote: SAMPLE_SOURCE_NOTE,
    rates: {
      inputPerMillion: 3,
      outputPerMillion: 12,
      cacheReadPerMillion: 0.3,
      batchInputPerMillion: 1.5,
      batchOutputPerMillion: 6,
      batchCacheReadPerMillion: 0.15,
    },
  },
  {
    id: "illustrative-efficient",
    displayName: "Illustrative Efficient",
    qualityRank: 200,
    pricingStatus: PRICING_STATUS,
    sourceNote: SAMPLE_SOURCE_NOTE,
    rates: {
      inputPerMillion: 1,
      outputPerMillion: 4,
      cacheReadPerMillion: 0.1,
      batchInputPerMillion: 0.5,
      batchOutputPerMillion: 2,
      batchCacheReadPerMillion: 0.05,
    },
  },
  {
    id: "illustrative-mini",
    displayName: "Illustrative Mini",
    qualityRank: 100,
    pricingStatus: PRICING_STATUS,
    sourceNote: SAMPLE_SOURCE_NOTE,
    rates: {
      inputPerMillion: 0.2,
      outputPerMillion: 0.8,
      cacheReadPerMillion: 0.02,
      batchInputPerMillion: 0.1,
      batchOutputPerMillion: 0.4,
      batchCacheReadPerMillion: 0.01,
    },
  },
];

export function listModels(): readonly ModelDefinition[] {
  return [...MODEL_CATALOG].sort((a, b) => b.qualityRank - a.qualityRank);
}

export function getModel(modelId: string): ModelDefinition {
  const model = MODEL_CATALOG.find((entry) => entry.id === modelId);
  if (!model) {
    throw new Error(
      `Unknown model "${modelId}". Use an id from the illustrative catalog.`,
    );
  }
  return model;
}

/**
 * Closest less-capable catalog model. Returns null when `modelId` is
 * already the lowest quality rank. Does not jump straight to the cheapest
 * model when an intermediate tier exists.
 */
export function findNextCheaperModel(modelId: string): ModelDefinition | null {
  const current = getModel(modelId);
  const next = MODEL_CATALOG.filter(
    (model) => model.qualityRank < current.qualityRank,
  ).sort((a, b) => b.qualityRank - a.qualityRank)[0];
  return next ?? null;
}
