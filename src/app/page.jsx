
"use client";

import { useEffect, useMemo, useState } from "react";

import {
  supabase,
  ensureAnonymousUser,
} from "../lib/supabase/client.js";

import WorkloadForm from "../components/WorkloadForm.jsx";

import {
  calculateMonthlyCost,
  recommendOptimizations,
  getModel,
  PRICING_DISCLAIMER,
} from "../lib/cost/index.js";

import {
  LayoutDashboard,
  Layers3,
  BrainCircuit,
  ChartNoAxesCombined,
  Settings,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  DollarSign,
  Activity,
  Cpu,
  ChevronDown,
  Menu,
  X,
  Sparkles,
  CircleCheck,
  Clock3,
  ArrowRight,
  SlidersHorizontal,
  AlertTriangle,
  Trash2,
} from "lucide-react";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* --------------------------------
   CONSTANTS
--------------------------------- */

const PROVIDER_COLORS = {
  OpenAI: "#10b981",
  Anthropic: "#a78bfa",
  Google: "#60a5fa",
  Mistral: "#f59e0b",
  DeepSeek: "#38bdf8",
  "Hosted Open-weight": "#f472b6",
  Other: "#94a3b8",
};

const spendingData = [
  { month: "Jul", current: 1480, optimized: 1100 },
  { month: "Aug", current: 1720, optimized: 1240 },
  { month: "Sep", current: 1580, optimized: 1160 },
  { month: "Oct", current: 2050, optimized: 1420 },
  { month: "Nov", current: 2240, optimized: 1510 },
  { month: "Dec", current: 1910, optimized: 1220 },
];

/* --------------------------------
   HELPERS
--------------------------------- */

const money = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

function formatRequests(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "0";

  if (number >= 1000000) {
    return `${(number / 1000000).toFixed(1)}M`;
  }

  if (number >= 1000) {
    return `${Math.round(number / 1000)}K`;
  }

  return String(number);
}

function extractCost(result) {
  if (typeof result === "number") return result;

  if (!result || typeof result !== "object") {
    return null;
  }

  const possibleValues = [
    result.finalMonthlyCostUsd,
    result.monthlyTotalCostUsd,
    result.totalMonthlyCostUsd,
    result.totalCostUsd,
  ];

  for (const value of possibleValues) {
    if (
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      return value;
    }
  }

  return null;
}

/* --------------------------------
   COST ANALYSIS
--------------------------------- */

function analyzeWorkload(workload) {
  if (!workload?.modelId) {
    throw new Error(
      "The selected workload does not contain a catalog model ID."
    );
  }

  const selectedModel = getModel(workload.modelId);

  if (!selectedModel) {
    throw new Error(
      `Model "${workload.modelId}" was not found in the model catalog.`
    );
  }

  const costInput = {
    requestsPerMonth: Number(
      workload.requestsPerMonth ?? workload.requests
    ),

    averageInputTokensPerRequest: Number(
      workload.averageInputTokensPerRequest ??
      workload.inputTokens
    ),

    averageOutputTokensPerRequest: Number(
      workload.averageOutputTokensPerRequest ??
      workload.outputTokens
    ),

    cacheableInputRatio: Number(
      workload.cacheableInputRatio ??
      workload.cacheShare ??
      0
    ),

    batchableRequestRatio: Number(
      workload.batchableRequestRatio ??
      workload.batchShare ??
      0
    ),

    routableRequestRatio: 0,

    minimumQualityRank: Number(
      workload.minimumQualityRank ?? 0
    ),
  };

  const numericFields = [
    costInput.requestsPerMonth,
    costInput.averageInputTokensPerRequest,
    costInput.averageOutputTokensPerRequest,
    costInput.cacheableInputRatio,
    costInput.batchableRequestRatio,
    costInput.minimumQualityRank,
  ];

  if (
    numericFields.some(
      (value) => !Number.isFinite(value)
    )
  ) {
    throw new Error(
      "Some workload values are missing or invalid. Please check your inputs."
    );
  }

  const baselineResult = calculateMonthlyCost(
    costInput,
    {
      primaryModelId: selectedModel.id,
      usePromptCaching: false,
      useBatchProcessing: false,
      useCommittedCapacity: false,
    }
  );

  const optimizationResult = recommendOptimizations(
    costInput,
    selectedModel.id
  );

  const baselineCost =
    extractCost(optimizationResult?.baseline) ??
    extractCost(baselineResult);

  const optimizedCost = extractCost(
    optimizationResult?.optimized
  );

  if (
    baselineCost === null ||
    optimizedCost === null
  ) {
    throw new Error(
      "The cost engine did not return valid monthly costs."
    );
  }

  const finalOptimizedCost = Math.min(
    baselineCost,
    Math.max(0, optimizedCost)
  );

  const monthlySavings = Math.max(
    0,
    baselineCost - finalOptimizedCost
  );

  const savingsPercent = baselineCost
    ? (monthlySavings / baselineCost) * 100
    : 0;

  return {
    ...workload,

    provider:
      selectedModel.provider ||
      workload.provider ||
      "Other",

    model:
      selectedModel.displayName ||
      selectedModel.name ||
      selectedModel.id,

    modelId: selectedModel.id,

    requests: formatRequests(
      costInput.requestsPerMonth
    ),

    monthlyCost: baselineCost,

    optimizedCost: finalOptimizedCost,

    monthlySavings,

    annualSavings: monthlySavings * 12,

    savingsPercent: Math.round(savingsPercent),

    pricingStatus: selectedModel.pricingStatus,

    optimizationRecommendations:
      optimizationResult.recommendations || [],

    costAnalysis: {
      baseline: optimizationResult.baseline,
      optimized: optimizationResult.optimized,

      combinedMonthlySavingsUsd:
        optimizationResult.combinedMonthlySavingsUsd,
    },

    status:
      monthlySavings > 0.005
        ? "Optimization available"
        : "Already optimized",
  };
}

/* --------------------------------
   STAT CARD
--------------------------------- */

function StatCard({
  title,
  value,
  change,
  positive,
  icon: Icon,
  detail,
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className="stat-label">{title}</span>

        <span className="stat-icon">
          <Icon size={18} />
        </span>
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-bottom">
        <span
          className={
            positive
              ? "trend positive"
              : "trend negative"
          }
        >
          {positive ? (
            <ArrowDownRight size={15} />
          ) : (
            <ArrowUpRight size={15} />
          )}

          {change}
        </span>

        <span className="stat-detail">
          {detail}
        </span>
      </div>
    </div>
  );
}

/* --------------------------------
   MAIN DASHBOARD
--------------------------------- */

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");

  const [workloads, setWorkloads] = useState([]);

  const [isLoaded, setIsLoaded] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [showAll, setShowAll] = useState(false);

  const [selectedWorkload, setSelectedWorkload] = useState(null);

  const [filterOpen, setFilterOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState("All");

  const [showWorkloadForm, setShowWorkloadForm] =
    useState(false);

  const [searchTerm, setSearchTerm] = useState("");

  const [notificationOpen, setNotificationOpen] =
    useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const [savingWorkload, setSavingWorkload] =
    useState(false);

  /* --------------------------------
     LOAD WORKLOADS FROM SUPABASE
  --------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadWorkloads() {
      try {
        setErrorMessage("");

        // Authenticate the user anonymously if necessary.
        const user = await ensureAnonymousUser();

        // Retrieve this user's workloads.
        const {
          data,
          error,
        } = await supabase
          .from("workloads")
          .select(
            "id, name, workload, created_at"
          )
          .eq("user_id", user.id)
          .order("created_at", {
            ascending: false,
          });

        if (error) {
          throw error;
        }

        let rows = data || [];

        /* --------------------------------
           RECALCULATE COSTS
        --------------------------------- */

        const recalculated = rows.map((row) => {
          try {
            return analyzeWorkload({
              ...row.workload,

              id: row.id,

              name: row.name,
            });
          } catch (error) {
            console.error(
              "Workload recalculation failed:",
              error
            );

            return {
              ...row.workload,

              id: row.id,

              name: row.name,

              status: "Cost analysis unavailable",

              monthlyCost: 0,

              optimizedCost: 0,

              monthlySavings: 0,

              annualSavings: 0,

              optimizationRecommendations: [],
            };
          }
        });

        if (!cancelled) {
          setWorkloads(recalculated);
          setErrorMessage("");
        }
      } catch (error) {
  console.error("Supabase loading failed:", {
    message: error?.message,
    code: error?.code,
    details: error?.details,
    hint: error?.hint,
    name: error?.name,
    error: String(error),
  });

        if (!cancelled) {
          setErrorMessage(
            "Could not load workloads from Supabase: " +
              (error.message || "Unknown error")
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoaded(true);
        }
      }
    }

    loadWorkloads();

    return () => {
      cancelled = true;
    };
  }, []);

  /* --------------------------------
     DASHBOARD CALCULATIONS
  --------------------------------- */

  const totalSpend = useMemo(
    () =>
      workloads.reduce(
        (sum, item) =>
          sum +
          (Number(item.monthlyCost) || 0),
        0
      ),
    [workloads]
  );

  const optimizedSpend = useMemo(
    () =>
      workloads.reduce(
        (sum, item) =>
          sum +
          (Number(item.optimizedCost) || 0),
        0
      ),
    [workloads]
  );

  const savings = Math.max(
    0,
    totalSpend - optimizedSpend
  );

  const savingsPercent = totalSpend
    ? Math.round(
        (savings / totalSpend) * 100
      )
    : 0;

  const annualSavings = savings * 12;

  /* --------------------------------
     PROVIDER BREAKDOWN
  --------------------------------- */

  const providerData = useMemo(
    () =>
      Object.values(
        workloads.reduce((groups, item) => {
          const provider =
            item.provider || "Other";

          if (!groups[provider]) {
            groups[provider] = {
              name: provider,

              value: 0,

              color:
                PROVIDER_COLORS[provider] ||
                PROVIDER_COLORS.Other,
            };
          }

          groups[provider].value +=
            Number(item.monthlyCost) || 0;

          return groups;
        }, {})
      ),
    [workloads]
  );

  /* --------------------------------
     RECOMMENDATIONS
  --------------------------------- */

  const allRecommendations = useMemo(
    () =>
      workloads
        .flatMap((workload) =>
          (
            workload.optimizationRecommendations ||
            []
          )
            .filter(
              (recommendation) =>
                recommendation.applicable &&
                Number(
                  recommendation.incrementalMonthlySavingsUsd
                ) > 0
            )
            .map((recommendation) => ({
              ...recommendation,

              workloadName: workload.name,

              workloadId: workload.id,
            }))
        )
        .sort(
          (a, b) =>
            Number(
              b.incrementalMonthlySavingsUsd
            ) -
            Number(
              a.incrementalMonthlySavingsUsd
            )
        ),
    [workloads]
  );

  /* --------------------------------
     SEARCH
  --------------------------------- */

  const filteredWorkloads = useMemo(
    () =>
      workloads.filter((item) => {
        const text = [
          item.name,
          item.provider,
          item.model,
        ]
          .join(" ")
          .toLowerCase();

        const matchesSearch = text.includes(
          searchTerm.toLowerCase()
        );

        const matchesStatus =
          statusFilter === "All" ||
          (statusFilter === "Optimization available" &&
            item.status === "Optimization available") ||
          (statusFilter === "Already optimized" &&
            item.status === "Already optimized");

        return matchesSearch && matchesStatus;
      }),
    [workloads, searchTerm, statusFilter]
  );

  /* --------------------------------
     ADD WORKLOAD
  --------------------------------- */

  function addWorkload() {
    setErrorMessage("");

    setShowWorkloadForm(true);
  }

  /* --------------------------------
     SAVE WORKLOAD TO SUPABASE
  --------------------------------- */

  async function saveWorkload(workload) {
    if (savingWorkload) return;

    try {
      setSavingWorkload(true);

      setErrorMessage("");

      // Ensure the user has an authenticated session.
      const user = await ensureAnonymousUser();

      // Validate workload values and model before saving.
      analyzeWorkload(workload);

      // Do not store a temporary client-side ID.
      const {
        id: ignoredId,
        ...workloadPayload
      } = workload;

      // Insert workload into Supabase.
      const {
        data,
        error,
      } = await supabase
        .from("workloads")
        .insert({
          user_id: user.id,

          name:
            workload.name ||
            "Untitled workload",

          workload: workloadPayload,
        })
        .select(
          "id, name, workload, created_at"
        )
        .single();

      if (error) {
        throw error;
      }

      if (!data) {
        throw new Error(
          "Supabase did not return the saved workload."
        );
      }

      // Use the database-generated ID.
      const savedWorkload = analyzeWorkload({
        ...data.workload,

        id: data.id,

        name: data.name,
      });

      // Update dashboard.
      setWorkloads((previous) => [
        savedWorkload,
        ...previous,
      ]);

      setShowWorkloadForm(false);

      setErrorMessage("");
    } catch (error) {
      console.error(
        "Workload save failed:",
        error
      );

      setErrorMessage(
        error.message ||
          "Could not save workload to Supabase."
      );
    } finally {
      setSavingWorkload(false);
    }
  }

  /* --------------------------------
     DELETE WORKLOAD FROM SUPABASE
  --------------------------------- */

  async function deleteWorkload(id) {
    if (!id) {
      setErrorMessage(
        "Cannot delete workload: missing database ID."
      );
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this workload?"
    );

    if (!confirmed) return;

    try {
      setErrorMessage("");

      const user = await ensureAnonymousUser();

      const { data, error } = await supabase
        .from("workloads")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id)
        .select("id");

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) {
        throw new Error(
          "No workload was deleted. Check the workload ID and user permissions."
        );
      }

      setWorkloads((previous) =>
        previous.filter((item) => item.id !== id)
      );

      console.log(
        "Workload deleted successfully:",
        data[0].id
      );
    } catch (error) {
      console.error("Delete workload failed:", {
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
      });

      setErrorMessage(
        error?.message || "Failed to delete workload."
      );
    }
  }


  /* --------------------------------
     NAVIGATION
  --------------------------------- */

  const navigation = [
    {
      name: "Overview",
      icon: LayoutDashboard,
    },
    {
      name: "Workloads",
      icon: Layers3,
    },
    {
      name: "Model Intelligence",
      icon: BrainCircuit,
    },
    {
      name: "Optimization",
      icon: Zap,
    },
    {
      name: "Analytics",
      icon: ChartNoAxesCombined,
    },
  ];

  /* --------------------------------
     RENDER
  --------------------------------- */

  return (
    <div className="app-shell">

      {/* MOBILE OVERLAY */}

      {sidebarOpen && (
        <button
          className="mobile-overlay"
          onClick={() =>
            setSidebarOpen(false)
          }
          aria-label="Close navigation"
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-mark">
            <BrainCircuit size={23} />
          </div>

          <span>
            token
            <span className="brand-highlight">
              wise
            </span>
          </span>

          <button
            className="mobile-close"
            onClick={() =>
              setSidebarOpen(false)
            }
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">
            M
          </div>

          <div className="workspace-info">
            <strong>Meterline Studio</strong>
            <span>Free workspace</span>
          </div>

          <ChevronDown size={16} />
        </div>

        <div className="nav-section-label">
          WORKSPACE
        </div>

        <nav className="main-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  activeNav === item.name
                    ? "active"
                    : ""
                }`}
                onClick={() => {
                  setActiveNav(item.name);

                  setSidebarOpen(false);
                }}
              >
                <Icon size={18} />

                <span>{item.name}</span>

                {item.name === "Optimization" &&
                  allRecommendations.length > 0 && (
                    <span className="nav-badge">
                      {Math.min(
                        allRecommendations.length,
                        9
                      )}
                    </span>
                  )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon">
              <Sparkles size={17} />
            </div>

            <strong>
              Unlock deeper insights
            </strong>

            <p>
              Discover more ways to reduce your AI infrastructure costs.
            </p>

            <button
              onClick={() =>
                setActiveNav("Optimization")
              }
            >
              Explore features
              <ArrowRight size={14} />
            </button>
          </div>

          <button
            className={`nav-item ${
              activeNav === "Settings"
                ? "active"
                : ""
            }`}
            onClick={() =>
              setActiveNav("Settings")
            }
          >
            <Settings size={18} />

            <span>Settings</span>
          </button>

          <div className="profile">
            <div className="profile-avatar">
              AK
            </div>

            <div className="profile-info">
              <strong>Workspace Admin</strong>
              <span>Local workspace</span>
            </div>

            <ChevronDown size={16} />
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* TOPBAR */}

        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() =>
                setSidebarOpen(true)
              }
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div className="breadcrumb">
              Workspace
              <span>/</span>
              <strong>{activeNav}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={16} />

              <input
                placeholder="Search workloads..."
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(
                    event.target.value
                  )
                }
              />

              <kbd>Search</kbd>
            </div>

            <button
              className="icon-button"
              aria-label="Notifications"
              onClick={() =>
                setNotificationOpen(
                  (value) => !value
                )
              }
            >
              <Bell size={19} />

              {errorMessage && (
                <span className="notification-dot" />
              )}
            </button>

            <div className="topbar-avatar">
              AK
            </div>
          </div>
        </header>

        <div className="dashboard-content">

          {/* ERROR MESSAGE */}

          {errorMessage && (
            <div
              className="form-error"
              role="alert"
            >
              <AlertTriangle size={16} />

              {errorMessage}

              <button
                onClick={() =>
                  setErrorMessage("")
                }
                aria-label="Dismiss error"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {/* NOTIFICATIONS */}

          {notificationOpen && (
            <div className="panel">
              <strong>
                Workspace notifications
              </strong>

              <p className="provider-caption">
                {errorMessage ||
                  "There are no new notifications."}
              </p>
            </div>
          )}

          {activeNav === "Overview" ? (
            <>
          {/* WELCOME */}

          <section className="welcome-section">
            <div>
              <div className="eyebrow">
                <span className="live-dot" />
                YOUR AI COST COMMAND CENTER
              </div>

              <h1>
                Welcome to TokenWise{" "}
                <span>✦</span>
              </h1>

              <p>
                Monitor your AI infrastructure and discover cost-saving opportunities.
              </p>
            </div>

            <div className="welcome-actions">
              <button className="secondary-button">
                <Clock3 size={16} />

                Current overview

                <ChevronDown size={15} />
              </button>

              <button
                className="primary-button"
                onClick={addWorkload}
              >
                <Plus size={17} />

                Add workload
              </button>
            </div>
          </section>

          {/* LOADING STATUS */}

          {!isLoaded && (
            <div className="panel">
              <p className="provider-caption">
                Connecting to your workspace and loading workloads...
              </p>
            </div>
          )}

          {/* STATISTICS */}

          <section className="stats-grid">
            <StatCard
              title="Current monthly spend"
              value={money(totalSpend)}
              change="Tracked"
              positive={false}
              icon={DollarSign}
              detail="across all workloads"
            />

            <StatCard
              title="Optimized monthly spend"
              value={money(optimizedSpend)}
              change="Estimated"
              positive
              icon={Zap}
              detail="after recommendations"
            />

            <StatCard
              title="Potential monthly savings"
              value={money(savings)}
              change={`${savingsPercent}%`}
              positive
              icon={Activity}
              detail="of current spending"
            />

            <StatCard
              title="Active workloads"
              value={String(
                workloads.length
              ).padStart(2, "0")}
              change="Tracked"
              positive
              icon={Cpu}
              detail="across AI providers"
            />
          </section>

          {/* CHARTS */}

          <section className="dashboard-grid">

            {/* SPENDING CHART */}

            <div className="panel spending-panel">
              <div className="panel-heading">
                <div>
                  <h2>Spending overview</h2>

                  <p>
                    Illustrative historical spending trend
                  </p>
                </div>

                <button className="subtle-button">
                  Monthly
                  <ChevronDown size={14} />
                </button>
              </div>

              <div className="chart-legend">
                <span>
                  <i className="legend-dot current-dot" />
                  Current spend
                </span>

                <span>
                  <i className="legend-dot optimized-dot" />
                  Optimized projection
                </span>
              </div>

              <div className="spending-chart">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <AreaChart
                    data={spendingData}
                    margin={{
                      top: 10,
                      right: 8,
                      left: -18,
                      bottom: 0,
                    }}
                  >
                    <defs>
                      <linearGradient
                        id="currentFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#10b981"
                          stopOpacity={0.19}
                        />

                        <stop
                          offset="100%"
                          stopColor="#10b981"
                          stopOpacity={0}
                        />
                      </linearGradient>

                      <linearGradient
                        id="optimizedFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#818cf8"
                          stopOpacity={0.16}
                        />

                        <stop
                          offset="100%"
                          stopColor="#818cf8"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      stroke="#202b3b"
                      strokeDasharray="3 5"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "#718096",
                        fontSize: 12,
                      }}
                    />

                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fill: "#718096",
                        fontSize: 11,
                      }}
                      tickFormatter={(value) =>
                        `$${value}`
                      }
                    />

                    <Tooltip
                      contentStyle={{
                        background: "#111c2b",
                        border:
                          "1px solid #263447",
                        borderRadius: 10,
                        color: "#fff",
                      }}
                      formatter={(value) => [
                        money(Number(value)),
                        "",
                      ]}
                    />

                    <Area
                      type="monotone"
                      dataKey="current"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fill="url(#currentFill)"
                    />

                    <Area
                      type="monotone"
                      dataKey="optimized"
                      stroke="#818cf8"
                      strokeWidth={2.5}
                      fill="url(#optimizedFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="chart-footnote">
                <span>
                  <span className="footnote-dot" />
                  Illustrative data, not actual usage
                </span>

                <span>USD · Monthly</span>
              </div>
            </div>

            {/* PROVIDER BREAKDOWN */}

            <div className="panel provider-panel">
              <div className="panel-heading">
                <div>
                  <h2>Provider breakdown</h2>

                  <p>
                    Monthly spend by provider
                  </p>
                </div>
              </div>

              <div className="provider-total">
                {money(totalSpend)}
              </div>

              <span className="provider-caption">
                Total tracked spend
              </span>

              <div className="provider-bars">
                {providerData.length === 0 ? (
                  <p className="provider-caption">
                    Add a workload to see provider spending.
                  </p>
                ) : (
                  providerData.map((provider) => {
                    const percentage =
                      totalSpend
                        ? Math.round(
                            (provider.value /
                              totalSpend) *
                              100
                          )
                        : 0;

                    return (
                      <div
                        className="provider-row"
                        key={provider.name}
                      >
                        <div className="provider-row-top">
                          <span>
                            <i
                              style={{
                                background:
                                  provider.color,
                              }}
                            />

                            {provider.name}
                          </span>

                          <strong>
                            {money(provider.value)}
                          </strong>
                        </div>

                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${percentage}%`,
                              background:
                                provider.color,
                            }}
                          />
                        </div>

                        <span className="provider-percentage">
                          {percentage}% of spend
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                className="text-link"
                onClick={() =>
                  setActiveNav("Analytics")
                }
              >
                View provider analytics

                <ArrowRight size={15} />
              </button>
            </div>
          </section>

          {/* WORKLOAD TABLE */}

          <section className="panel workloads-panel">
            <div className="panel-heading workload-heading">
              <div>
                <h2>AI workloads</h2>

                <p>
                  Monitor usage and identify optimization opportunities.
                </p>
              </div>

              <div className="workload-actions">
                <div style={{ position: "relative" }}>
                  <button
                    className="secondary-button compact"
                    onClick={() => setFilterOpen((value) => !value)}
                    aria-expanded={filterOpen}
                  >
                    <SlidersHorizontal size={15} />
                    Filter
                  </button>
                  {filterOpen && (
                    <div
                      className="panel"
                      style={{
                        position: "absolute",
                        right: 0,
                        top: "calc(100% + 8px)",
                        zIndex: 20,
                        minWidth: 210,
                        padding: 12,
                        display: "grid",
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: 13 }}>Filter by status</strong>
                      {["All", "Optimization available", "Already optimized"].map((option) => (
                        <button
                          key={option}
                          className="secondary-button"
                          style={{ justifyContent: "flex-start" }}
                          onClick={() => {
                            setStatusFilter(option);
                            setFilterOpen(false);
                          }}
                        >
                          {statusFilter === option ? "✓ " : ""}
                          {option}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  className="primary-button compact"
                  onClick={addWorkload}
                >
                  <Plus size={16} />
                  Add workload
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="workload-table">
                <thead>
                  <tr>
                    <th>WORKLOAD</th>
                    <th>PROVIDER / MODEL</th>
                    <th>REQUESTS / MO</th>
                    <th>CURRENT COST</th>
                    <th>OPTIMIZED COST</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredWorkloads.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="empty-state">
                          <Cpu size={30} />

                          <strong>
                            {searchTerm
                              ? "No matching workloads"
                              : "No workloads added yet"}
                          </strong>

                          <p>
                            Add your first workload to calculate its estimated monthly AI costs.
                          </p>

                          {!searchTerm && (
                            <button
                              className="primary-button"
                              onClick={addWorkload}
                            >
                              <Plus size={16} />

                              Add your first workload
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    (
                      showAll
                        ? filteredWorkloads
                        : filteredWorkloads.slice(0, 3)
                    ).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="workload-name">
                            <span
                              className="workload-symbol"
                              style={{
                                color:
                                  item.color ||
                                  PROVIDER_COLORS[
                                    item.provider
                                  ] ||
                                  "#10b981",
                              }}
                            >
                              <Cpu size={17} />
                            </span>

                            <button
                              type="button"
                              onClick={() => setSelectedWorkload(item)}
                              style={{
                                border: 0,
                                background: "transparent",
                                color: "inherit",
                                padding: 0,
                                cursor: "pointer",
                                fontWeight: 700,
                                textAlign: "left",
                              }}
                              title={`View ${item.name} details`}
                            >
                              {item.name}
                            </button>
                          </div>
                        </td>

                        <td>
                          <div className="model-name">
                            {item.provider}
                          </div>

                          <div className="model-subtitle">
                            {item.model}
                          </div>
                        </td>

                        <td className="table-number">
                          {formatRequests(
                            item.requestsPerMonth ??
                              item.requests
                          )}
                        </td>

                        <td className="table-number">
                          {money(item.monthlyCost)}
                        </td>

                        <td className="table-number optimized-number">
                          {money(item.optimizedCost)}
                        </td>

                        <td>
                          <span className="status-pill">
                            <span />

                            {item.status}
                          </span>
                        </td>

                        <td>
                          <button
                            className="icon-button"
                            aria-label={`Delete ${item.name}`}
                            onClick={() =>
                              deleteWorkload(item.id)
                            }
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span>
                Showing{" "}
                {Math.min(
                  filteredWorkloads.length,
                  showAll
                    ? filteredWorkloads.length
                    : 3
                )}{" "}
                of {filteredWorkloads.length} workloads
              </span>

              {filteredWorkloads.length > 3 && (
                <button
                  className="text-link"
                  onClick={() =>
                    setShowAll(
                      (previous) => !previous
                    )
                  }
                >
                  {showAll
                    ? "Show less"
                    : "View all workloads"}

                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          </section>

          {/* RECOMMENDATIONS AND SYSTEM HEALTH */}

          <section className="bottom-grid">

            {/* RECOMMENDATIONS */}

            <div className="panel recommendation-panel">
              <div className="recommendation-heading">
                <div className="recommendation-icon">
                  <Sparkles size={19} />
                </div>

                <div>
                  <span className="recommendation-kicker">
                    INTELLIGENT INSIGHTS
                  </span>

                  <h2>
                    Optimization opportunities
                  </h2>
                </div>
              </div>

              {allRecommendations.length === 0 ? (
                <div className="recommendation-item">
                  <div className="rec-number">
                    01
                  </div>

                  <div className="rec-content">
                    <strong>
                      No optimization recommendations yet
                    </strong>

                    <p>
                      Add a workload to calculate model, caching and batch optimization opportunities.
                    </p>
                  </div>
                </div>
              ) : (
                allRecommendations
                  .slice(0, 3)
                  .map(
                    (recommendation, index) => (
                      <div
                        className="recommendation-item"
                        key={`${recommendation.workloadId}-${recommendation.id}`}
                      >
                        <div className="rec-number">
                          {String(index + 1).padStart(
                            2,
                            "0"
                          )}
                        </div>

                        <div className="rec-content">
                          <strong>
                            {recommendation.title}
                          </strong>

                          <p>
                            {recommendation.summary}
                          </p>

                          <span className="rec-saving">
                            {recommendation.workloadName}
                            {" · "}
                            Potential saving:{" "}
                            {money(
                              recommendation.incrementalMonthlySavingsUsd
                            )}
                            {" / month"}
                          </span>
                        </div>

                        <ArrowRight size={17} />
                      </div>
                    )
                  )
              )}

              <button
                className="text-link"
                onClick={() =>
                  setActiveNav("Optimization")
                }
              >
                Explore all recommendations

                <ArrowRight size={15} />
              </button>
            </div>

            {/* SYSTEM HEALTH */}

            <div className="panel health-panel">
              <div className="panel-heading">
                <div>
                  <h2>System health</h2>

                  <p>
                    Workspace monitoring status
                  </p>
                </div>

                <span className="health-indicator">
                  <i />
                  Operational
                </span>
              </div>

              <div className="health-row">
                <div className="health-icon">
                  <CircleCheck size={18} />
                </div>

                <div>
                  <strong>Cost engine</strong>

                  <span>
                    Calculation service ready
                  </span>
                </div>

                <span className="health-status">
                  Ready
                </span>
              </div>

              <div className="health-row">
                <div className="health-icon">
                  <CircleCheck size={18} />
                </div>

                <div>
                  <strong>Model catalog</strong>

                  <span>
                    Catalog pricing loaded
                  </span>
                </div>

                <span className="health-status">
                  Ready
                </span>
              </div>

              <div className="health-row">
                <div className="health-icon pending-icon">
                  <Clock3 size={18} />
                </div>

                <div>
                  <strong>
                    Provider connections
                  </strong>

                  <span>
                    Live integration not configured
                  </span>
                </div>

                <span className="health-status pending-text">
                  Pending
                </span>
              </div>

              <div className="health-note">
                <Zap size={15} />

                Provider connections are not required for manual estimates.
              </div>
            </div>
          </section>

          {/* ANNUAL SAVINGS */}

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>
                  Annual savings projection
                </h2>

                <p>
                  Based on current monthly optimization estimates.
                </p>
              </div>
            </div>

            <div className="provider-total">
              {money(annualSavings)}
            </div>

            <span className="provider-caption">
              Estimated potential savings over 12 months
            </span>
          </section>

          {/* PRICING DISCLAIMER */}

          <section className="panel">
            <div className="health-note">
              <AlertTriangle size={16} />

              {PRICING_DISCLAIMER}
            </div>
          </section>

          {/* FOOTER */}

          <footer className="dashboard-footer">
            <span>
              © 2026 TokenWise. Built for smarter AI economics.
            </span>

            <span>
              Estimates depend on the selected catalog pricing.
            </span>
          </footer>
            </>
          ) : (
            <section className="panel" style={{ padding: 24, minHeight: 420 }}>
              <div className="panel-heading" style={{ marginBottom: 24 }}>
                <div>
                  <h1 style={{ fontSize: 26, marginBottom: 8 }}>{activeNav}</h1>
                  <p className="provider-caption">
                    Explore and manage information calculated from your saved TokenWise workloads.
                  </p>
                </div>
                {activeNav === "Workloads" && (
                  <button className="primary-button compact" onClick={addWorkload}>
                    <Plus size={16} /> Add workload
                  </button>
                )}
              </div>

              {activeNav === "Workloads" && (
                <div style={{ display: "grid", gap: 12 }}>
                  {filteredWorkloads.length === 0 ? (
                    <p className="provider-caption">No workloads match your search and filter.</p>
                  ) : filteredWorkloads.map((item) => (
                    <div key={item.id} className="panel" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
                      <div>
                        <strong>{item.name}</strong>
                        <p className="provider-caption">{item.provider} · {item.model} · {item.requests} requests/month</p>
                        <span className="provider-caption">Current {money(item.monthlyCost)} · Optimized {money(item.optimizedCost)}</span>
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button className="secondary-button compact" onClick={() => setSelectedWorkload(item)}>View details</button>
                        <button className="icon-button" aria-label={`Delete ${item.name}`} onClick={() => deleteWorkload(item.id)}><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeNav === "Model Intelligence" && (
                <div style={{ display: "grid", gap: 12 }}>
                  {workloads.length === 0 ? <p className="provider-caption">Add a workload to see the models in use.</p> : workloads.map((item) => (
                    <div key={item.id} className="panel" style={{ padding: 16 }}>
                      <strong>{item.model}</strong>
                      <p className="provider-caption">{item.provider} · Workload: {item.name}</p>
                      <p className="provider-caption">Estimated monthly cost: {money(item.monthlyCost)} · Optimized: {money(item.optimizedCost)}</p>
                      <button className="text-link" onClick={() => setSelectedWorkload(item)}>View workload analysis <ArrowRight size={14} /></button>
                    </div>
                  ))}
                </div>
              )}

              {activeNav === "Optimization" && (
                <div style={{ display: "grid", gap: 14 }}>
                  {allRecommendations.length === 0 ? (
                    <p className="provider-caption">No applicable savings recommendations were returned for the saved workloads.</p>
                  ) : allRecommendations.map((recommendation, index) => (
                    <div key={`${recommendation.workloadId}-${recommendation.id}`} className="panel" style={{ padding: 16 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                        <strong>{index + 1}. {recommendation.title}</strong>
                        <strong style={{ color: "#34d399" }}>{money(recommendation.incrementalMonthlySavingsUsd)}/mo</strong>
                      </div>
                      <p className="provider-caption">{recommendation.summary}</p>
                      <button className="text-link" onClick={() => {
                        const target = workloads.find((item) => item.id === recommendation.workloadId);
                        if (target) setSelectedWorkload(target);
                      }}>View {recommendation.workloadName} <ArrowRight size={14} /></button>
                    </div>
                  ))}
                </div>
              )}

              {activeNav === "Analytics" && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
                  <div className="panel" style={{ padding: 18 }}>
                    <span className="provider-caption">Tracked monthly spend</span>
                    <h2>{money(totalSpend)}</h2>
                  </div>
                  <div className="panel" style={{ padding: 18 }}>
                    <span className="provider-caption">Optimized monthly spend</span>
                    <h2>{money(optimizedSpend)}</h2>
                  </div>
                  <div className="panel" style={{ padding: 18 }}>
                    <span className="provider-caption">Potential monthly savings</span>
                    <h2>{money(savings)}</h2>
                  </div>
                  <div className="panel" style={{ padding: 18 }}>
                    <span className="provider-caption">Annual savings estimate</span>
                    <h2>{money(annualSavings)}</h2>
                  </div>

                  <div className="panel" style={{ padding: 18, gridColumn: "1 / -1" }}>
                    <h2 style={{ marginBottom: 6 }}>Spending by workload</h2>
                    <p className="provider-caption">Current and optimized monthly estimates for each saved workload.</p>
                    {workloads.length === 0 ? (
                      <p className="provider-caption" style={{ marginTop: 18 }}>Add a workload to see spending comparisons.</p>
                    ) : (
                      <div style={{ width: "100%", height: 300, marginTop: 12 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={workloads.map((item) => ({
                              name: item.name,
                              current: Number(item.monthlyCost) || 0,
                              optimized: Number(item.optimizedCost) || 0,
                            }))}
                            margin={{ top: 12, right: 12, left: 8, bottom: 48 }}
                          >
                            <CartesianGrid stroke="#263447" strokeDasharray="3 5" vertical={false} />
                            <XAxis
                              dataKey="name"
                              interval={0}
                              angle={-20}
                              textAnchor="end"
                              height={65}
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tickFormatter={(value) => `$${value}`}
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={{ background: "#111c2b", border: "1px solid #263447", borderRadius: 10, color: "#fff" }}
                              formatter={(value) => money(Number(value))}
                            />
                            <Legend />
                            <Bar dataKey="current" name="Current spend" fill="#10b981" radius={[5, 5, 0, 0]} />
                            <Bar dataKey="optimized" name="Optimized spend" fill="#818cf8" radius={[5, 5, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  <div className="panel" style={{ padding: 18 }}>
                    <h2 style={{ marginBottom: 6 }}>Provider usage distribution</h2>
                    <p className="provider-caption">Share of tracked monthly spend by provider.</p>
                    {providerData.length === 0 ? (
                      <p className="provider-caption" style={{ marginTop: 18 }}>No provider data yet.</p>
                    ) : (
                      <div style={{ width: "100%", height: 280, marginTop: 12 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={providerData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="46%"
                              outerRadius={88}
                              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                              labelLine={false}
                            >
                              {providerData.map((provider) => (
                                <Cell key={provider.name} fill={provider.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{ background: "#111c2b", border: "1px solid #263447", borderRadius: 10, color: "#fff" }}
                              formatter={(value) => money(Number(value))}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  <div className="panel" style={{ padding: 18 }}>
                    <h2 style={{ marginBottom: 6 }}>Current vs optimized total</h2>
                    <p className="provider-caption">Monthly cost comparison across all saved workloads.</p>
                    <div style={{ width: "100%", height: 280, marginTop: 12 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            { name: "Current", amount: totalSpend },
                            { name: "Optimized", amount: optimizedSpend },
                          ]}
                          margin={{ top: 12, right: 12, left: 8, bottom: 8 }}
                        >
                          <CartesianGrid stroke="#263447" strokeDasharray="3 5" vertical={false} />
                          <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 12 }} axisLine={false} tickLine={false} />
                          <YAxis tickFormatter={(value) => `$${value}`} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{ background: "#111c2b", border: "1px solid #263447", borderRadius: 10, color: "#fff" }}
                            formatter={(value) => money(Number(value))}
                          />
                          <Bar dataKey="amount" name="Monthly cost" fill="#10b981" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="panel" style={{ padding: 18, gridColumn: "1 / -1" }}>
                    <h2 style={{ marginBottom: 6 }}>Provider breakdown</h2>
                    {providerData.length === 0 ? (
                      <p className="provider-caption">No provider data yet.</p>
                    ) : providerData.map((provider) => (
                      <div key={provider.name} className="provider-row" style={{ marginTop: 14 }}>
                        <div className="provider-row-top">
                          <span>{provider.name}</span>
                          <strong>{money(provider.value)}</strong>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${totalSpend ? (provider.value / totalSpend) * 100 : 0}%`,
                              background: provider.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeNav === "Settings" && (
                <div style={{ display: "grid", gap: 16, maxWidth: 760 }}>
                  <div className="panel" style={{ padding: 18 }}>
                    <h2>Workspace</h2>
                    <p className="provider-caption">Meterline Studio · Free workspace</p>
                    <p className="provider-caption">Your workloads are stored in Supabase and associated with your anonymous workspace session.</p>
                  </div>
                  <div className="panel" style={{ padding: 18 }}>
                    <h2>Pricing and estimates</h2>
                    <p className="provider-caption">{PRICING_DISCLAIMER}</p>
                  </div>
                  <div className="panel" style={{ padding: 18 }}>
                    <h2>Data summary</h2>
                    <p className="provider-caption">{workloads.length} saved workload(s) · {providerData.length} provider(s) represented.</p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {selectedWorkload && (
        <div
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedWorkload(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "rgba(2, 6, 23, 0.76)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="workload-detail-title"
            className="panel"
            style={{ width: "min(680px, 100%)", maxHeight: "85vh", overflowY: "auto", padding: 24 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "flex-start" }}>
              <div>
                <span className="recommendation-kicker">WORKLOAD DETAILS</span>
                <h2 id="workload-detail-title" style={{ marginTop: 8 }}>{selectedWorkload.name}</h2>
                <p className="provider-caption">{selectedWorkload.provider} · {selectedWorkload.model}</p>
              </div>
              <button className="icon-button" aria-label="Close details" onClick={() => setSelectedWorkload(null)}><X size={18} /></button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, margin: "20px 0" }}>
              <div className="panel" style={{ padding: 14 }}><span className="provider-caption">Current / month</span><h2>{money(selectedWorkload.monthlyCost)}</h2></div>
              <div className="panel" style={{ padding: 14 }}><span className="provider-caption">Optimized / month</span><h2>{money(selectedWorkload.optimizedCost)}</h2></div>
              <div className="panel" style={{ padding: 14 }}><span className="provider-caption">Potential savings</span><h2>{money(selectedWorkload.monthlySavings)}</h2></div>
            </div>
            <p><strong>Requests per month:</strong> {formatRequests(selectedWorkload.requestsPerMonth ?? selectedWorkload.requests)}</p>
            <p><strong>Annual savings estimate:</strong> {money(selectedWorkload.annualSavings)}</p>
            <p><strong>Status:</strong> {selectedWorkload.status}</p>
            <h3 style={{ marginTop: 22 }}>Optimization recommendations</h3>
            {(selectedWorkload.optimizationRecommendations || []).length === 0 ? (
              <p className="provider-caption">No applicable recommendations are available for this workload.</p>
            ) : (
              <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
                {selectedWorkload.optimizationRecommendations.map((recommendation) => (
                  <div key={recommendation.id} className="panel" style={{ padding: 14 }}>
                    <strong>{recommendation.title}</strong>
                    <p className="provider-caption">{recommendation.summary}</p>
                    {Number(recommendation.incrementalMonthlySavingsUsd) > 0 && (
                      <span className="rec-saving">Potential saving: {money(recommendation.incrementalMonthlySavingsUsd)} / month</span>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 22 }}>
              <button className="primary-button" onClick={() => setSelectedWorkload(null)}>Close</button>
            </div>
          </section>
        </div>
      )}

      {/* WORKLOAD FORM */}

      {showWorkloadForm && (
        <WorkloadForm
          onClose={() =>
            setShowWorkloadForm(false)
          }
          onSave={saveWorkload}
        />
      )}
    </div>
  );
}
