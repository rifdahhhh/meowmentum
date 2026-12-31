"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  BriefcaseBusiness,
  CheckCircle2,
  Filter,
  Info,
  Loader2,
  LogIn,
  RotateCcw,
  TrendingUp,
  Undo2,
} from "lucide-react";
import {
  AnalyticsDistributionChart,
  AnalyticsFunnelChart,
  AnalyticsOutcomesChart,
  AnalyticsTrendChart,
} from "@/components/analytics/analytics-charts";
import { useAuth } from "@/components/auth-provider";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import {
  ANALYTICS_DATE_RANGES,
  DEFAULT_ANALYTICS_FILTERS,
  computeAnalyticsSummary,
  computeApplicationTrends,
  computeEmploymentTypeDistribution,
  computeOutcomeBreakdown,
  computeSourceDistribution,
  computeStatusFunnel,
  filterAnalyticsApplications,
  formatAnalyticsPercentage,
  hasActiveAnalyticsFilters,
  resolveAnalyticsDateBounds,
  type AnalyticsApplicationRecord,
  type AnalyticsFilters,
} from "@/lib/analytics";
import { listAnalyticsApplications } from "@/lib/analytics-service";
import { getLocalDateKey } from "@/lib/calendar";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { APPLICATION_STATUSES, JOB_SOURCES } from "@/types/application";

const selectClass =
  "w-full rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-sm text-cat-text focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30";
const labelClass =
  "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";

export function AnalyticsManager() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();

  const [records, setRecords] = useState<AnalyticsApplicationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [todayKey, setTodayKey] = useState<string | null>(null);
  const [filters, setFilters] = useState<AnalyticsFilters>(
    DEFAULT_ANALYTICS_FILTERS
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setTodayKey(getLocalDateKey(new Date()));
    });
    return () => {
      active = false;
    };
  }, []);

  const fetchAnalytics = useCallback(async () => {
    if (!user || !isConfigured) return;

    const supabase = createClient();
    if (!supabase) return;

    setIsLoading(true);
    setLoadError(null);
    try {
      const rows = await listAnalyticsApplications(supabase);
      setRecords(rows);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load analytics data."
      );
    } finally {
      setIsLoading(false);
    }
  }, [user, isConfigured]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (!user || !isConfigured) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setRecords([]);
          setLoadError(null);
          setIsLoading(false);
        }
      });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) void fetchAnalytics();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, fetchAnalytics]);

  const bounds = useMemo(
    () => resolveAnalyticsDateBounds(filters, todayKey ?? ""),
    [filters, todayKey]
  );

  const filteredRecords = useMemo(
    () => filterAnalyticsApplications(records, filters, bounds),
    [records, filters, bounds]
  );

  const analytics = useMemo(() => {
    const summary = computeAnalyticsSummary(filteredRecords);
    return {
      summary,
      funnel: computeStatusFunnel(filteredRecords),
      outcomes: computeOutcomeBreakdown(summary),
      sourceDistribution: computeSourceDistribution(filteredRecords),
      employmentDistribution:
        computeEmploymentTypeDistribution(filteredRecords),
      trends: computeApplicationTrends(
        filteredRecords,
        { dateRange: filters.dateRange },
        bounds
      ),
    };
  }, [filteredRecords, filters.dateRange, bounds]);

  function updateFilter<K extends keyof AnalyticsFilters>(
    key: K,
    value: AnalyticsFilters[K]
  ) {
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  function resetFilters() {
    setFilters(DEFAULT_ANALYTICS_FILTERS);
  }

  if (authLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
        Checking your session...
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <AlertCircle className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Supabase Configuration Required
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Update <code className="rounded bg-muted px-1 py-0.5">.env.local</code>{" "}
          with your Supabase project URL and anon key to view live analytics.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <CatMascotLogo className="mx-auto h-12 w-12" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to view your analytics
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Application metrics and charts are calculated from your private
          records and protected by Row Level Security.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
          >
            <LogIn className="h-4 w-4" />
            Sign In
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2.5 text-sm font-semibold text-cat-text hover:bg-cat-peach/50"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const filtersActive = hasActiveAnalyticsFilters(filters);
  const customRangeError =
    filters.dateRange === "custom" && bounds.invalid
      ? filters.customFrom &&
        filters.customTo &&
        filters.customFrom > filters.customTo
        ? "Start date must be on or before end date."
        : "Choose valid custom dates."
      : null;

  const { summary } = analytics;
  const metricCards = [
    {
      label: "Total Applications",
      value: summary.total.toLocaleString(),
      note: filtersActive
        ? "Applications matching the current filters"
        : "All saved applications",
      icon: BriefcaseBusiness,
      badgeBg: "bg-cat-peach/80",
    },
    {
      label: "Active Applications",
      value: summary.active.toLocaleString(),
      note: "In progress: Applied through Offering",
      icon: Activity,
      badgeBg: "bg-cat-yellow/80",
    },
    {
      label: "Accepted",
      value: summary.accepted.toLocaleString(),
      note: "Current status: Accepted",
      icon: CheckCircle2,
      badgeBg: "bg-cat-sage/80",
    },
    {
      label: "Rejected",
      value: summary.rejected.toLocaleString(),
      note: "Current status: Rejected",
      icon: AlertCircle,
      badgeBg: "bg-cat-pink/80",
    },
    {
      label: "Withdrawn",
      value: summary.withdrawn.toLocaleString(),
      note: "Current status: Withdrawn",
      icon: Undo2,
      badgeBg: "bg-muted",
    },
    {
      label: "Response Rate",
      value:
        summary.responseRate === null
          ? "—"
          : formatAnalyticsPercentage(summary.responseRate),
      note:
        summary.eligibleCount > 0
          ? `${summary.respondedCount} of ${summary.eligibleCount} eligible application${
              summary.eligibleCount === 1 ? "" : "s"
            } had progress or an outcome`
          : "No eligible applications after excluding Withdrawn",
      icon: TrendingUp,
      badgeBg: "bg-cat-brown/20",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Understand response rates, status distribution, and application
          momentum from your saved records.
        </p>
      </div>

      {loadError && records.length === 0 ? (
        <div className="rounded-2xl border border-destructive/30 bg-cat-pink/25 p-8 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-destructive" />
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            Could not load analytics data
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void fetchAnalytics()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-cat-text hover:bg-cat-peach/40"
          >
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      ) : isLoading || !todayKey ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
          Gathering your little insights...
        </div>
      ) : records.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
          <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
          <CatMascotLogo className="mx-auto h-12 w-12" />
          <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
            Nothing here yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Every great journey starts somewhere! Add your first application to
            unlock real metrics and charts. Analytics are calculated directly
            from your saved application records.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/applications"
              className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
            >
              <BriefcaseBusiness className="h-4 w-4" />
              Go to Applications
            </Link>
            <Link
              href="/importer"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2.5 text-sm font-semibold text-cat-text hover:bg-cat-peach/50"
            >
              Import a Job
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section
            aria-label="Analytics filters"
            className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-cat-orange" />
                <h2 className="font-display text-base font-bold text-cat-text">
                  Filters
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Showing {filteredRecords.length} of {records.length}{" "}
                  application{records.length === 1 ? "" : "s"}
                </span>
                {filtersActive && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-cat-cream px-2.5 py-1.5 text-[11px] font-semibold text-cat-text transition-colors hover:bg-cat-peach/40"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset filters
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="analytics-date-range" className={labelClass}>
                  Date Range
                </label>
                <select
                  id="analytics-date-range"
                  value={filters.dateRange}
                  onChange={(event) =>
                    updateFilter(
                      "dateRange",
                      event.target.value as AnalyticsFilters["dateRange"]
                    )
                  }
                  className={selectClass}
                >
                  {ANALYTICS_DATE_RANGES.map((range) => (
                    <option key={range.value} value={range.value}>
                      {range.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="analytics-status-filter" className={labelClass}>
                  Application Status
                </label>
                <select
                  id="analytics-status-filter"
                  value={filters.status}
                  onChange={(event) =>
                    updateFilter(
                      "status",
                      event.target.value as AnalyticsFilters["status"]
                    )
                  }
                  className={selectClass}
                >
                  <option value="All">All statuses</option>
                  {APPLICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="analytics-source-filter" className={labelClass}>
                  Job Source
                </label>
                <select
                  id="analytics-source-filter"
                  value={filters.source}
                  onChange={(event) =>
                    updateFilter(
                      "source",
                      event.target.value as AnalyticsFilters["source"]
                    )
                  }
                  className={selectClass}
                >
                  <option value="All">All sources</option>
                  {JOB_SOURCES.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filters.dateRange === "custom" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-xl">
                <div className="space-y-1.5">
                  <label htmlFor="analytics-from-date" className={labelClass}>
                    From Date
                  </label>
                  <input
                    id="analytics-from-date"
                    type="date"
                    value={filters.customFrom}
                    onChange={(event) =>
                      updateFilter("customFrom", event.target.value)
                    }
                    className={selectClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="analytics-to-date" className={labelClass}>
                    To Date
                  </label>
                  <input
                    id="analytics-to-date"
                    type="date"
                    value={filters.customTo}
                    onChange={(event) =>
                      updateFilter("customTo", event.target.value)
                    }
                    className={selectClass}
                  />
                </div>
              </div>
            )}

            {customRangeError && (
              <p
                role="alert"
                className="mt-2 text-xs font-medium text-destructive"
              >
                {customRangeError}
              </p>
            )}

            <p className="mt-3 text-[11px] text-muted-foreground">
              Date filters use each application&apos;s submission date, and
              relative ranges end today.
            </p>
          </section>

          {filteredRecords.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
              <PawPrintIcon className="mx-auto h-9 w-9 text-cat-peach" />
              <h2 className="mt-2 font-display text-lg font-bold text-cat-text">
                No applications match these filters
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Try widening the date range or clearing the status and source
                filters to see your analytics.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <section
                aria-label="Application metrics"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
              >
                {metricCards.map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <div
                      key={metric.label}
                      className="rounded-2xl border border-border bg-card p-5 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {metric.label}
                          </p>
                          <p className="mt-2 font-display text-3xl font-extrabold text-cat-text">
                            {metric.value}
                          </p>
                        </div>
                        <div
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-cat-text",
                            metric.badgeBg
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>
                      <p className="mt-3 text-xs font-medium text-muted-foreground">
                        {metric.note}
                      </p>
                    </div>
                  );
                })}
              </section>

              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-cat-cream/70 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cat-brown" />
                <p>
                  <strong className="font-semibold text-cat-text">
                    Response rate definition:
                  </strong>{" "}
                  applications whose current status is Screening, Assessment,
                  Interview, Offering, Accepted, or Rejected, divided by all
                  filtered applications excluding Withdrawn. Withdrawn
                  applications are excluded because withdrawal does not confirm
                  an employer response.
                </p>
              </div>

              <div className="grid gap-6 xl:grid-cols-3">
                <section
                  aria-label="Application funnel"
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5 xl:col-span-2"
                >
                  <div className="mb-4">
                    <h2 className="font-display text-base font-bold text-cat-text sm:text-lg">
                      Application Funnel
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Current status distribution across your filtered
                      applications.
                    </p>
                  </div>
                  <AnalyticsFunnelChart data={analytics.funnel} />
                </section>

                <section
                  aria-label="Application outcomes"
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
                >
                  <div className="mb-4">
                    <h2 className="font-display text-base font-bold text-cat-text sm:text-lg">
                      Application Outcomes
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Active applications compared with final outcomes.
                    </p>
                  </div>
                  <AnalyticsOutcomesChart data={analytics.outcomes} />
                </section>
              </div>

              <section
                aria-label="Application trends"
                className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
              >
                <div className="mb-4">
                  <h2 className="font-display text-base font-bold text-cat-text sm:text-lg">
                    Application Trends
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Applications submitted over time, based on submission
                    dates.
                  </p>
                </div>
                <AnalyticsTrendChart trends={analytics.trends} />
              </section>

              <div className="grid gap-6 lg:grid-cols-2">
                <section
                  aria-label="Source analysis"
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
                >
                  <div className="mb-4">
                    <h2 className="font-display text-base font-bold text-cat-text sm:text-lg">
                      Source Analysis
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Distribution by job source or platform.
                    </p>
                  </div>
                  <AnalyticsDistributionChart
                    data={analytics.sourceDistribution}
                    tone="orange"
                  />
                </section>

                <section
                  aria-label="Employment type analysis"
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
                >
                  <div className="mb-4">
                    <h2 className="font-display text-base font-bold text-cat-text sm:text-lg">
                      Employment Type Analysis
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Distribution by employment type.
                    </p>
                  </div>
                  <AnalyticsDistributionChart
                    data={analytics.employmentDistribution}
                    tone="brown"
                  />
                </section>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
