
"use client";

import { useMemo, useState } from "react";
import { X, Plus, Cpu, Zap, Sparkles, AlertCircle } from "lucide-react";
import { listModels } from "../lib/cost/index.js";

const MODELS = listModels();

const PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google",
  "Mistral",
  "DeepSeek",
  "Hosted Open-weight",
];

const PROVIDER_COLORS = {
  OpenAI: "#10a37f",
  Anthropic: "#d97757",
  Google: "#4285f4",
  Mistral: "#f59e0b",
  DeepSeek: "#2563eb",
  "Hosted Open-weight": "#8b5cf6",
};

const QUALITY_OPTIONS = [
  { label: "Economy", value: "economy", rank: 200 },
  { label: "Balanced", value: "balanced", rank: 300 },
  { label: "High", value: "high", rank: 400 },
];

const INITIAL_FORM = {
  name: "",
  provider: "OpenAI",
  modelId: "",
  requestsPerMonth: "10000",
  averageInputTokensPerRequest: "1000",
  averageOutputTokensPerRequest: "500",
  taskType: "General",
  quality: "balanced",
  cacheShare: "30",
  batchShare: "20",
};

const inputClass =
  "w-full rounded-lg border border-white/10 bg-[#0b1220] px-3 py-3 text-sm text-white outline-none focus:border-blue-500";

export default function WorkloadForm({ onClose, onSave }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiMessage, setAiMessage] = useState("");
  const [aiSuccess, setAiSuccess] = useState(false);

  const providerModels = useMemo(
    () => MODELS.filter((model) => model.provider === form.provider),
    [form.provider]
  );

  const selectedModel =
    providerModels.find((model) => model.id === form.modelId) ||
    providerModels[0];

  const currentModelId = selectedModel?.id || "";

  function updateField(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
    setError("");
  }

  function handleProviderChange(provider) {
    const firstModel = MODELS.find(
      (model) => model.provider === provider
    );

    setForm((previous) => ({
      ...previous,
      provider,
      modelId: firstModel?.id || "",
    }));

    setError("");
  }

  async function handleAIAnalysis() {
    setError("");
    setAiMessage("");
    setAiSuccess(false);

    if (description.trim().length < 15) {
      setError("Please describe your workload using at least 15 characters.");
      return;
    }

    if (description.trim().length > 3000) {
      setError("Your description must be 3000 characters or fewer.");
      return;
    }

    setAnalyzing(true);

    try {
      const response = await fetch("/api/analyze-workload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          description: description.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to analyze your workload."
        );
      }

      const data = result.data;

      const matchedModel = MODELS.find(
        (model) => model.id === data.modelId
      );

      const provider =
        matchedModel?.provider ||
        (PROVIDERS.includes(data.provider) ? data.provider : "OpenAI");

      const qualityOption =
        QUALITY_OPTIONS.find(
          (option) => option.value === data.quality
        ) || QUALITY_OPTIONS[1];

      setForm((previous) => ({
        ...previous,
        name: data.workloadName || previous.name,
        provider,
        modelId: matchedModel?.id || "",
        requestsPerMonth:
          data.requestsPerMonth != null
            ? String(data.requestsPerMonth)
            : previous.requestsPerMonth,
        averageInputTokensPerRequest:
          data.averageInputTokensPerRequest != null
            ? String(data.averageInputTokensPerRequest)
            : previous.averageInputTokensPerRequest,
        averageOutputTokensPerRequest:
          data.averageOutputTokensPerRequest != null
            ? String(data.averageOutputTokensPerRequest)
            : previous.averageOutputTokensPerRequest,
        taskType:
          data.taskType === "Other" ? "General" : data.taskType,
        quality: qualityOption.value,
        cacheShare: String(
          Math.round((data.cacheableInputRatio || 0) * 100)
        ),
        batchShare: String(
          Math.round((data.batchableRequestRatio || 0) * 100)
        ),
      }));

      setAiSuccess(true);
      setAiMessage(
        "AI analysis completed. Review and edit the extracted fields below before saving."
      );
    } catch (analysisError) {
      setError(
        analysisError.message ||
          "AI analysis failed. You can still enter the information manually."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    const requests = Number(form.requestsPerMonth);
    const inputTokens = Number(form.averageInputTokensPerRequest);
    const outputTokens = Number(form.averageOutputTokensPerRequest);
    const cacheShare = Number(form.cacheShare);
    const batchShare = Number(form.batchShare);

    if (!form.name.trim()) {
      setError("Please enter a workload name.");
      return;
    }

    if (!selectedModel) {
      setError("Please select a valid model.");
      return;
    }

    if (
      !Number.isSafeInteger(requests) ||
      requests <= 0 ||
      !Number.isSafeInteger(inputTokens) ||
      inputTokens <= 0 ||
      !Number.isSafeInteger(outputTokens) ||
      outputTokens <= 0
    ) {
      setError("Requests and token values must be positive whole numbers.");
      return;
    }

    if (
      !Number.isFinite(cacheShare) ||
      cacheShare < 0 ||
      cacheShare > 100 ||
      !Number.isFinite(batchShare) ||
      batchShare < 0 ||
      batchShare > 100
    ) {
      setError("Cache and batch percentages must be between 0 and 100.");
      return;
    }

    const qualityOption = QUALITY_OPTIONS.find(
      (option) => option.value === form.quality
    );

    if (
      !qualityOption ||
      selectedModel.qualityRank < qualityOption.rank
    ) {
      setError(
        "The selected model does not meet your quality requirement. Choose a stronger model or lower the requirement."
      );
      return;
    }

    const workload = {
      id: `workload-${Date.now()}`,
      name: form.name.trim(),
      provider: selectedModel.provider,
      model: selectedModel.displayName,
      modelId: selectedModel.id,

      requests,
      inputTokens,
      outputTokens,

      requestsPerMonth: requests,
      averageInputTokensPerRequest: inputTokens,
      averageOutputTokensPerRequest: outputTokens,

      taskType: form.taskType,
      quality: form.quality,
      qualityRequirement: form.quality,
      minimumQualityRank: qualityOption.rank,

      cacheShare: cacheShare / 100,
      batchShare: batchShare / 100,

      cacheableInputRatio: cacheShare / 100,
      batchableRequestRatio: batchShare / 100,
      routableRequestRatio: 0,

      monthlyCost: 0,
      optimizedCost: 0,
      monthlySavings: 0,
      savingsPercent: 0,

      status: "Awaiting cost analysis",
      color: PROVIDER_COLORS[selectedModel.provider] || "#64748b",
      pricingStatus: selectedModel.pricingStatus,
      createdAt: new Date().toISOString(),
    };

    try {
      setSaving(true);
      onSave(workload);
    } catch (submitError) {
      setError(
        submitError?.message || "Unable to save this workload."
      );
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111827] shadow-2xl">

        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#111827] px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold text-white">
              Add workload
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Describe your LLM usage to estimate and optimize costs.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close form"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-7 p-6">

          {/* AI WORKLOAD INTAKE */}
          <section className="rounded-xl border border-blue-500/30 bg-blue-500/[0.06] p-5">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={20} className="text-blue-400" />
              <h3 className="font-semibold text-white">
                AI workload assistant
              </h3>
              <span className="ml-auto rounded-full bg-blue-500/15 px-2 py-1 text-xs text-blue-300">
                Gemini AI
              </span>
            </div>

            <p className="mb-4 text-sm leading-6 text-gray-400">
              Describe how your application uses AI. TokenWise will
              extract the workload details and populate the form for you.
            </p>

            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={3000}
              rows={5}
              placeholder="Example: We use GPT-4.1 for our customer support chatbot. We process 50,000 requests monthly, with around 2,000 input tokens and 800 output tokens per request. About 30% of input tokens are cacheable and 20% of requests can be processed in batches. We require high quality."
              className="w-full resize-y rounded-lg border border-white/10 bg-[#0b1220] px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-gray-600 focus:border-blue-500"
            />

            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                Do not include API keys or confidential information.
              </span>
              <span className="text-xs text-gray-500">
                {description.length}/3000
              </span>
            </div>

            <button
              type="button"
              onClick={handleAIAnalysis}
              disabled={analyzing || !description.trim()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles size={17} />
              {analyzing ? "Analyzing workload..." : "Analyze with AI"}
            </button>

            {analyzing && (
              <p className="mt-3 text-center text-xs text-blue-300">
                Gemini is extracting your workload information. Please wait.
              </p>
            )}

            {aiSuccess && (
              <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-sm text-emerald-300">
                {aiMessage}
              </div>
            )}
          </section>

          {/* WORKLOAD DETAILS */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Cpu size={18} className="text-blue-400" />
              <h3 className="font-semibold text-white">
                Workload details
              </h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Workload name
                </label>
                <input
                  value={form.name}
                  onChange={(event) =>
                    updateField("name", event.target.value)
                  }
                  placeholder="e.g. Customer support chatbot"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Provider
                  </label>
                  <select
                    value={form.provider}
                    onChange={(event) =>
                      handleProviderChange(event.target.value)
                    }
                    className={inputClass}
                  >
                    {PROVIDERS.map((provider) => (
                      <option key={provider} value={provider}>
                        {provider}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Model
                  </label>
                  <select
                    value={currentModelId}
                    onChange={(event) =>
                      updateField("modelId", event.target.value)
                    }
                    className={inputClass}
                  >
                    {providerModels.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedModel && (
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                  <p className="text-xs text-amber-300">
                    Selected model: {selectedModel.displayName}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    This development catalog uses illustrative rates,
                    not verified live provider pricing.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* MONTHLY USAGE */}
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Zap size={18} className="text-amber-400" />
              <h3 className="font-semibold text-white">
                Monthly usage profile
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Requests / month
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.requestsPerMonth}
                  onChange={(event) =>
                    updateField("requestsPerMonth", event.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Input tokens / request
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.averageInputTokensPerRequest}
                  onChange={(event) =>
                    updateField(
                      "averageInputTokensPerRequest",
                      event.target.value
                    )
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Output tokens / request
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.averageOutputTokensPerRequest}
                  onChange={(event) =>
                    updateField(
                      "averageOutputTokensPerRequest",
                      event.target.value
                    )
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-2 block text-sm text-gray-300">
                Task type
              </label>
              <select
                value={form.taskType}
                onChange={(event) =>
                  updateField("taskType", event.target.value)
                }
                className={inputClass}
              >
                <option value="General">General purpose</option>
                <option value="Chat">Chat / conversation</option>
                <option value="Coding">Code generation</option>
                <option value="Reasoning">Complex reasoning</option>
                <option value="Classification">Classification</option>
                <option value="Extraction">Data extraction</option>
                <option value="Summarization">Summarization</option>
              </select>
            </div>

            <div className="mt-4">
              <label className="mb-2 block text-sm text-gray-300">
                Minimum quality requirement
              </label>
              <select
                value={form.quality}
                onChange={(event) =>
                  updateField("quality", event.target.value)
                }
                className={inputClass}
              >
                {QUALITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-gray-500">
                Optimization recommendations will respect this minimum
                quality tier.
              </p>
            </div>
          </section>

          {/* OPTIMIZATION */}
          <section>
            <h3 className="mb-4 font-semibold text-white">
              Optimization opportunities
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Cacheable input share (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={form.cacheShare}
                  onChange={(event) =>
                    updateField("cacheShare", event.target.value)
                  }
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-gray-500">
                  Share of input tokens that may be reused.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Batchable requests (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={form.batchShare}
                  onChange={(event) =>
                    updateField("batchShare", event.target.value)
                  }
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-gray-500">
                  Share of requests that can tolerate asynchronous
                  processing.
                </p>
              </div>
            </div>
          </section>

          {/* ERRORS */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <p className="text-xs leading-5 text-gray-400">
              Estimates use illustrative development pricing. They are
              not live quotes and should not be used for purchasing or
              budgeting until official provider rates are verified.
            </p>
          </div>

          {/* ACTIONS */}
          <div className="flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 px-5 py-3 text-sm font-medium text-gray-300 transition hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || analyzing}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus size={16} />
              {saving ? "Adding..." : "Add workload"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
