
const PRICING_STATUS = "illustrative";

const PRICING_DISCLAIMER =
  "All model prices and optimization capabilities in this demo are illustrative estimates, not verified live provider data. Confirm current rates, caching support, batch discounts, and model capabilities on each provider's official documentation before making purchasing decisions.";

const SAMPLE_SOURCE_NOTE =
  "Illustrative demo rate and capability assumptions. Not verified against the provider's current pricing.";

const RATE_TIERS = {
  flagship: {
    inputPerMillion: 10,
    outputPerMillion: 30,
    cacheReadPerMillion: 1,
    batchInputPerMillion: 5,
    batchOutputPerMillion: 15,
    batchCacheReadPerMillion: 0.5,
  },
  mid: {
    inputPerMillion: 3,
    outputPerMillion: 12,
    cacheReadPerMillion: 0.3,
    batchInputPerMillion: 1.5,
    batchOutputPerMillion: 6,
    batchCacheReadPerMillion: 0.15,
  },
  small: {
    inputPerMillion: 1,
    outputPerMillion: 4,
    cacheReadPerMillion: 0.1,
    batchInputPerMillion: 0.5,
    batchOutputPerMillion: 2,
    batchCacheReadPerMillion: 0.05,
  },
};

const PROVIDER_MODELS = [
  {
    provider: "OpenAI",
    models: [
      { id: "openai-flagship", displayName: "GPT-4.1", tier: "flagship", qualityRank: 400 },
      { id: "openai-mid", displayName: "GPT-4.1 mini", tier: "mid", qualityRank: 300 },
      { id: "openai-small", displayName: "GPT-4.1 nano", tier: "small", qualityRank: 200 },
    ],
  },
  {
    provider: "Anthropic",
    models: [
      { id: "anthropic-flagship", displayName: "Claude Opus", tier: "flagship", qualityRank: 400 },
      { id: "anthropic-mid", displayName: "Claude Sonnet", tier: "mid", qualityRank: 300 },
      { id: "anthropic-small", displayName: "Claude Haiku", tier: "small", qualityRank: 200 },
    ],
  },
  {
    provider: "Google",
    models: [
      { id: "google-flagship", displayName: "Gemini Pro", tier: "flagship", qualityRank: 400 },
      { id: "google-mid", displayName: "Gemini Flash", tier: "mid", qualityRank: 300 },
      { id: "google-small", displayName: "Gemini Flash Lite", tier: "small", qualityRank: 200 },
    ],
  },
  {
    provider: "Mistral",
    models: [
      { id: "mistral-flagship", displayName: "Mistral Large", tier: "flagship", qualityRank: 400 },
      { id: "mistral-mid", displayName: "Mistral Small", tier: "mid", qualityRank: 300 },
      { id: "mistral-small", displayName: "Ministral", tier: "small", qualityRank: 200 },
    ],
  },
  {
    provider: "DeepSeek",
    models: [
      { id: "deepseek-flagship", displayName: "DeepSeek R1", tier: "flagship", qualityRank: 400 },
      { id: "deepseek-mid", displayName: "DeepSeek V3", tier: "mid", qualityRank: 300 },
      { id: "deepseek-small", displayName: "DeepSeek Chat", tier: "small", qualityRank: 200 },
    ],
  },
  {
    provider: "Hosted Open-weight",
    models: [
      { id: "hosted-flagship", displayName: "Llama 3.3 70B", tier: "flagship", qualityRank: 400 },
      { id: "hosted-mid", displayName: "Llama 3.1 8B", tier: "mid", qualityRank: 300 },
      { id: "hosted-small", displayName: "Qwen 2.5 7B", tier: "small", qualityRank: 200 },
    ],
  },
];

const MODEL_CATALOG = PROVIDER_MODELS.flatMap(({ provider, models }) =>
  models.map((model) => ({
    ...model,
    provider,
    pricingStatus: PRICING_STATUS,
    sourceNote: SAMPLE_SOURCE_NOTE,

    // Demo assumptions only. Verify actual provider/model support before production use.
    supportsCaching: true,
    supportsBatch: true,

    rates: { ...RATE_TIERS[model.tier] },
  }))
);

function listModels() {
  return [...MODEL_CATALOG].sort(
    (a, b) =>
      b.qualityRank - a.qualityRank ||
      a.provider.localeCompare(b.provider) ||
      a.displayName.localeCompare(b.displayName)
  );
}


const MODEL_ID_ALIASES = {
  "openai-gpt-6-2-sol": "openai-flagship",
  "openai-gpt-6-luna": "openai-mid",
};

export function getModel(modelId) {
  const compatibleModelId =
    MODEL_ID_ALIASES[modelId] || modelId;

  const model = MODEL_CATALOG.find(
    (item) => item.id === compatibleModelId
  );

  if (!model) {
    throw new Error(
      `Unknown model "${modelId}". Select a model from the catalog.`
    );
  }

  return model;
}


function findNextCheaperModel(modelId, minimumQualityRank = 0) {
  const current = getModel(modelId);

  return (
    MODEL_CATALOG.filter(
      (model) =>
        model.qualityRank < current.qualityRank &&
        model.qualityRank >= minimumQualityRank
    ).sort((a, b) => b.qualityRank - a.qualityRank)[0] ?? null
  );
}

export {
  MODEL_CATALOG,
  PRICING_DISCLAIMER,
  PRICING_STATUS,
  findNextCheaperModel,
  getModel,
  listModels,
};
