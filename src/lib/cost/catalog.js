
const PRICING_STATUS = "illustrative";
const PRICING_VERIFIED_DATE = "2026-12-21";

const PRICING_DISCLAIMER =
  "Provider-published USD prices per million text tokens, checked December 21, 2026. Prices may change. Estimates exclude cache-write and storage charges, regional premiums, taxes, tool fees and other additional charges. Gemini 3.8 Flash promotional pricing ends December 31, 2026. Verify provider pricing before purchasing.";

const PROVIDER_SOURCES = {
  OpenAI: "https://developers.openai.com/api/docs/pricing",
  Anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  Google: "https://ai.google.dev/gemini-api/docs/pricing",
  Mistral: "https://docs.mistral.ai/inference/pricing",
  DeepSeek: "https://api-docs.deepseek.com/quick_start/pricing/",
  "Together AI": "https://www.together.ai/pricing",
};

const SAMPLE_SOURCE_NOTE =
  "Provider-published pricing checked 2026-12-21. See PRICING_SOURCES.md for model-specific details.";

function model({
  id,
  displayName,
  apiModelId,
  tier,
  qualityRank,
  provider,
  input,
  output,
  cache,
  batchInput,
  batchOutput,
  batchCache,
  supportsCaching = true,
  supportsBatch = false,
  pricingNote = "",
}) {
  return {
    id,
    displayName,
    apiModelId,
    tier,
    qualityRank,
    provider,
    pricingStatus: PRICING_STATUS,
    pricingVerifiedDate: PRICING_VERIFIED_DATE,
    sourceUrl: PROVIDER_SOURCES[provider],
    sourceNote: SAMPLE_SOURCE_NOTE,
    pricingNote,
    supportsCaching,
    supportsBatch,
    rates: {
      inputPerMillion: input,
      outputPerMillion: output,
      cacheReadPerMillion: cache ?? input,
      batchInputPerMillion: batchInput ?? input,
      batchOutputPerMillion: batchOutput ?? output,
      batchCacheReadPerMillion: batchCache ?? cache ?? input,
    },
  };
}

const MODEL_CATALOG = [
  // OPENAI
  model({
    id: "openai-flagship",
    displayName: "GPT-6.3 Astra",
    apiModelId: "gpt-6.3-astra",
    provider: "OpenAI",
    tier: "flagship",
    qualityRank: 400,
    input: 8,
    output: 40,
    cache: 0.4,
    batchInput: 4,
    batchOutput: 20,
    batchCache: 0.2,
    supportsBatch: true,
  }),
  model({
    id: "openai-mid",
    displayName: "GPT-6.2 Sol",
    apiModelId: "gpt-6.2-sol",
    provider: "OpenAI",
    tier: "mid",
    qualityRank: 300,
    input: 2,
    output: 10,
    cache: 0.1,
    batchInput: 1,
    batchOutput: 5,
    batchCache: 0.05,
    supportsBatch: true,
  }),
  model({
    id: "openai-small",
    displayName: "GPT-6 Luna",
    apiModelId: "gpt-6-luna",
    provider: "OpenAI",
    tier: "small",
    qualityRank: 200,
    input: 0.1,
    output: 0.5,
    cache: 0.01,
    batchInput: 0.05,
    batchOutput: 0.25,
    batchCache: 0.005,
    supportsBatch: true,
  }),

  // ANTHROPIC
  model({
    id: "anthropic-flagship",
    displayName: "Claude Fable 5.2",
    apiModelId: "claude-fable-5-2",
    provider: "Anthropic",
    tier: "flagship",
    qualityRank: 400,
    input: 8,
    output: 40,
    cache: 0.2,
    batchInput: 4,
    batchOutput: 20,
    batchCache: 0.1,
    supportsBatch: true,
    pricingNote: "Cache-write charges are additional.",
  }),
  model({
    id: "anthropic-mid",
    displayName: "Claude Opus 5.5",
    apiModelId: "claude-opus-5-5",
    provider: "Anthropic",
    tier: "mid",
    qualityRank: 300,
    input: 4,
    output: 20,
    cache: 0.2,
    batchInput: 2,
    batchOutput: 10,
    batchCache: 0.1,
    supportsBatch: true,
    pricingNote: "Cache-write charges are additional.",
  }),
  model({
    id: "anthropic-small",
    displayName: "Claude Haiku 5.5",
    apiModelId: "claude-haiku-5-5",
    provider: "Anthropic",
    tier: "small",
    qualityRank: 200,
    input: 0.1,
    output: 0.5,
    cache: 0.01,
    batchInput: 0.05,
    batchOutput: 0.25,
    batchCache: 0.005,
    supportsBatch: true,
    pricingNote: "Rates shown for prompts up to 100,000 tokens. Larger prompts cost more. Cache-write charges are additional.",
  }),

  // GOOGLE GEMINI DEVELOPER API
  model({
    id: "google-flagship",
    displayName: "Gemini 4 Carbon",
    apiModelId: "gemini-4-carbon",
    provider: "Google",
    tier: "flagship",
    qualityRank: 400,
    input: 4,
    output: 20,
    cache: 0.2,
    batchInput: 2,
    batchOutput: 10,
    batchCache: 0.1,
    supportsBatch: true,
    pricingNote: "Implicit caching only. No explicit context caching.",
  }),
  model({
    id: "google-mid",
    displayName: "Gemini 4 Neon",
    apiModelId: "gemini-4-neon",
    provider: "Google",
    tier: "mid",
    qualityRank: 300,
    input: 3,
    output: 15,
    cache: 0.15,
    batchInput: 1.5,
    batchOutput: 7.5,
    batchCache: 0.075,
    supportsBatch: true,
    pricingNote: "Implicit caching only. No explicit context caching.",
  }),
  model({
    id: "google-small",
    displayName: "Gemini 3.8 Flash",
    apiModelId: "gemini-3.8-flash",
    provider: "Google",
    tier: "small",
    qualityRank: 200,
    input: 0.75,
    output: 3.75,
    cache: 0.075,
    batchInput: 0.375,
    batchOutput: 1.875,
    batchCache: 0.0375,
    supportsBatch: true,
    pricingNote: "Promotional rates through December 31, 2026. From January 1, 2027, standard rates become $1.50 input, $7.50 output and $0.15 cached input per million tokens. Cache storage is charged separately.",
  }),

  // MISTRAL
  model({
    id: "mistral-flagship",
    displayName: "Mistral Large 4",
    apiModelId: "mistral-large-4-0",
    provider: "Mistral",
    tier: "flagship",
    qualityRank: 400,
    input: 0.7,
    output: 2.1,
    cache: 0.07,
    supportsBatch: false,
  }),
  model({
    id: "mistral-mid",
    displayName: "Mistral 5 Flash",
    apiModelId: "mistral-5-flash",
    provider: "Mistral",
    tier: "mid",
    qualityRank: 300,
    input: 0.21,
    output: 0.6,
    cache: 0.025,
    supportsBatch: false,
    pricingNote: "Public preview. No batch discount applied.",
  }),
  model({
    id: "mistral-small",
    displayName: "Mistral 5 Nano",
    apiModelId: "mistral-5-nano",
    provider: "Mistral",
    tier: "small",
    qualityRank: 200,
    input: 0.105,
    output: 0.3,
    cache: 0.0125,
    supportsBatch: false,
    pricingNote: "Public preview. No batch discount applied.",
  }),

  // DEEPSEEK
  model({
    id: "deepseek-flagship",
    displayName: "DeepSeek V4 Pro (Peak)",
    apiModelId: "deepseek-v4-pro",
    provider: "DeepSeek",
    tier: "flagship",
    qualityRank: 400,
    input: 1.32,
    output: 3.96,
    cache: 0.044,
    supportsBatch: false,
    pricingNote: "Peak rates. DeepSeek publishes separate off-peak rates.",
  }),
  model({
    id: "deepseek-mid",
    displayName: "DeepSeek V4.1 Flash (Peak)",
    apiModelId: "deepseek-flash",
    provider: "DeepSeek",
    tier: "mid",
    qualityRank: 300,
    input: 0.3,
    output: 1.2,
    cache: 0.006,
    supportsBatch: false,
    pricingNote: "Peak rates. Same API endpoint as the off-peak entry.",
  }),
  model({
    id: "deepseek-small",
    displayName: "DeepSeek V4.1 Flash (Off-Peak)",
    apiModelId: "deepseek-flash",
    provider: "DeepSeek",
    tier: "small",
    qualityRank: 200,
    input: 0.15,
    output: 0.6,
    cache: 0.003,
    supportsBatch: false,
    pricingNote: "Off-peak pricing profile for the same API model. Rates are half of peak rates.",
  }),

  // TOGETHER AI
  model({
    id: "hosted-flagship",
    displayName: "Muse Spark Open 816B A42B",
    apiModelId: "meta-models/Muse-Spark-Open-816B-A42B",
    provider: "Together AI",
    tier: "flagship",
    qualityRank: 400,
    input: 1.25,
    output: 4.25,
    cache: 0.15,
    supportsBatch: false,
  }),
  model({
    id: "hosted-mid",
    displayName: "GLM-5.3",
    apiModelId: "zai-org/GLM-5.3",
    provider: "Together AI",
    tier: "mid",
    qualityRank: 300,
    input: 1.26,
    output: 3.96,
    cache: 0.234,
    supportsBatch: false,
  }),
  model({
    id: "hosted-small",
    displayName: "Qwen3.5 9B",
    apiModelId: "Qwen/Qwen3.5-9B",
    provider: "Together AI",
    tier: "small",
    qualityRank: 200,
    input: 0.17,
    output: 0.25,
    cache: 0,
    supportsCaching: false,
    supportsBatch: false,
    pricingNote: "No cached-input rate listed.",
  }),
];

function listModels() {
  return [...MODEL_CATALOG].sort(
    (a, b) =>
      b.qualityRank - a.qualityRank ||
      a.provider.localeCompare(b.provider) ||
      a.displayName.localeCompare(b.displayName)
  );
}

const MODEL_ID_ALIASES = {
  "openai-gpt-6-2-sol": "openai-mid",
  "openai-gpt-6-luna": "openai-small",
};

function getModel(modelId) {
  const compatibleModelId =
    MODEL_ID_ALIASES[modelId] || modelId;

  const found = MODEL_CATALOG.find(
    (item) => item.id === compatibleModelId
  );

  if (!found) {
    throw new Error(
      `Unknown model "${modelId}". Select a model from the catalog.`
    );
  }

  return found;
}

function findNextCheaperModel(modelId, minimumQualityRank = 0) {
  const current = getModel(modelId);

  return (
    MODEL_CATALOG.filter(
      (item) =>
        item.qualityRank < current.qualityRank &&
        item.qualityRank >= minimumQualityRank
    ).sort((a, b) => b.qualityRank - a.qualityRank)[0] ?? null
  );
}

export {
  MODEL_CATALOG,
  PRICING_DISCLAIMER,
  PRICING_STATUS,
  PRICING_VERIFIED_DATE,
  PROVIDER_SOURCES,
  findNextCheaperModel,
  getModel,
  listModels,
};
