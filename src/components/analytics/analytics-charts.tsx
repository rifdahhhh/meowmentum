import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatAnalyticsPercentage,
  type ApplicationTrendResult,
  type DistributionDatum,
  type OutcomeDatum,
  type OutcomeKey,
  type StatusFunnelDatum,
} from "@/lib/analytics";
import type { ApplicationStatus } from "@/types/application";

const FUNNEL_BAR_STYLES: Record<ApplicationStatus, string> = {
  Applied: "bg-cat-brown/55",
  Screening: "bg-cat-yellow",
  Assessment: "bg-cat-peach",
  Interview: "bg-cat-orange",
  Offering: "bg-cat-sage",
  Accepted: "bg-cat-brown",
  Rejected: "bg-destructive/75",
  Withdrawn: "bg-muted-foreground/35",
};

const OUTCOME_BAR_STYLES: Record<OutcomeKey, string> = {
  active: "bg-cat-orange",
  accepted: "bg-cat-sage",
  rejected: "bg-destructive/75",
  withdrawn: "bg-muted-foreground/40",
};

const DISTRIBUTION_TONE_STYLES = {
  orange: "bg-cat-orange",
  brown: "bg-cat-brown/75",
  sage: "bg-cat-sage",
} as const;

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-cat-cream/45 px-4 py-8 text-center">
      <BarChart3 className="h-7 w-7 text-cat-peach" />
      <p className="mt-2 text-xs font-medium text-muted-foreground">{message}</p>
    </div>
  );
}

export function AnalyticsFunnelChart({
  data,
}: {
  data: StatusFunnelDatum[];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return <ChartEmptyState message="No status data for the current filters." />;
  }

  const maxCount = Math.max(...data.map((item) => item.count), 1);

  return (
    <ul className="space-y-3">
      {data.map((item) => (
        <li key={item.status}>
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-cat-text">{item.status}</span>
            <span className="shrink-0 text-muted-foreground">
              <span className="font-bold text-cat-text">{item.count}</span>
              {" · "}
              {formatAnalyticsPercentage(item.percentage)}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                FUNNEL_BAR_STYLES[item.status]
              )}
              style={{
                width:
                  item.count > 0
                    ? `${Math.max((item.count / maxCount) * 100, 4)}%`
                    : "0%",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AnalyticsOutcomesChart({
  data,
}: {
  data: OutcomeDatum[];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return <ChartEmptyState message="No outcome data for the current filters." />;
  }

  const maxCount = Math.max(...data.map((item) => item.count), 1);

  return (
    <div>
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label="Outcome composition"
      >
        {data.map((item) =>
          item.count > 0 ? (
            <div
              key={item.key}
              className={cn("h-full", OUTCOME_BAR_STYLES[item.key])}
              style={{ width: `${item.percentage}%` }}
              title={`${item.label}: ${item.count}`}
            />
          ) : null
        )}
      </div>

      <ul className="mt-4 space-y-3.5">
        {data.map((item) => (
          <li key={item.key}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-cat-text">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    OUTCOME_BAR_STYLES[item.key]
                  )}
                />
                {item.label}
              </span>
              <span className="shrink-0 text-muted-foreground">
                <span className="font-bold text-cat-text">{item.count}</span>
                {" · "}
                {formatAnalyticsPercentage(item.percentage)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  OUTCOME_BAR_STYLES[item.key]
                )}
                style={{
                  width:
                    item.count > 0
                      ? `${Math.max((item.count / maxCount) * 100, 4)}%`
                      : "0%",
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AnalyticsTrendChart({
  trends,
}: {
  trends: ApplicationTrendResult;
}) {
  if (trends.points.length === 0) {
    return (
      <ChartEmptyState message="No submission dates are available for the current selection." />
    );
  }

  const maxCount = Math.max(...trends.points.map((point) => point.count), 1);
  const plotHeight = 144;
  const minWidth = Math.max(
    trends.points.length * (trends.grouping === "week" ? 46 : 58),
    320
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
        <span className="rounded-full bg-cat-peach/60 px-2.5 py-0.5 font-semibold text-cat-text">
          Grouped by {trends.grouping}
        </span>
        <span>
          <strong className="font-bold text-cat-text">
            {trends.includedCount}
          </strong>{" "}
          applicant{trends.includedCount === 1 ? "" : "s"} shown
        </span>
        {trends.undatedCount > 0 && (
          <span>
            {trends.undatedCount} without a submission date not shown
          </span>
        )}
      </div>

      <div className="overflow-x-auto pb-1">
        <div style={{ minWidth: `${minWidth}px` }}>
          <ul
            className="flex items-end gap-2 pt-5"
            aria-label={`Applications submitted per ${trends.grouping}`}
          >
            {trends.points.map((point) => {
              const barHeight =
                point.count > 0
                  ? Math.max((point.count / maxCount) * plotHeight, 8)
                  : 2;

              return (
                <li
                  key={point.key}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end"
                  aria-label={`${point.fullLabel}: ${point.count} application${
                    point.count === 1 ? "" : "s"
                  }`}
                  title={`${point.fullLabel}: ${point.count} application${
                    point.count === 1 ? "" : "s"
                  }`}
                >
                  <div
                    className="flex w-full items-end justify-center"
                    style={{ height: `${plotHeight}px` }}
                  >
                    <div
                      className="relative flex w-full max-w-[36px] flex-col items-center justify-end"
                      style={{ height: `${barHeight}px` }}
                    >
                      <span
                        className={cn(
                          "absolute -top-5 whitespace-nowrap text-[10px] font-bold",
                          point.count > 0
                            ? "text-cat-text"
                            : "text-muted-foreground/70"
                        )}
                      >
                        {point.count}
                      </span>
                      <div
                        className={cn(
                          "h-full w-full rounded-t-md",
                          point.count > 0 ? "bg-cat-orange" : "bg-muted"
                        )}
                      />
                    </div>
                  </div>
                  <span className="mt-1.5 whitespace-nowrap text-[10px] font-medium text-muted-foreground">
                    {point.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsDistributionChart({
  data,
  tone = "orange",
}: {
  data: DistributionDatum[];
  tone?: keyof typeof DISTRIBUTION_TONE_STYLES;
}) {
  if (data.length === 0) {
    return <ChartEmptyState message="No distribution data for the current filters." />;
  }

  const maxCount = Math.max(...data.map((item) => item.count), 1);

  return (
    <ul className="space-y-3">
      {data.map((item) => (
        <li key={item.label}>
          <div className="flex items-start justify-between gap-3 text-xs">
            <span className="min-w-0 break-words font-semibold text-cat-text">
              {item.label}
            </span>
            <span className="shrink-0 text-muted-foreground">
              <span className="font-bold text-cat-text">{item.count}</span>
              {" · "}
              {formatAnalyticsPercentage(item.percentage)}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                DISTRIBUTION_TONE_STYLES[tone]
              )}
              style={{
                width:
                  item.count > 0
                    ? `${Math.max((item.count / maxCount) * 100, 4)}%`
                    : "0%",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
