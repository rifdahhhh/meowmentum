import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
  type JobSource,
} from "@/types/application";

export const ANALYTICS_DATE_RANGES = [
  { value: "all", label: "All Time" },
  { value: "last30", label: "Last 30 Days" },
  { value: "last3m", label: "Last 3 Months" },
  { value: "last6m", label: "Last 6 Months" },
  { value: "custom", label: "Custom Range" },
] as const;

export type AnalyticsDateRange =
  (typeof ANALYTICS_DATE_RANGES)[number]["value"];

export interface AnalyticsApplicationRecord {
  status: ApplicationStatus;
  source: string | null;
  employment_type: string | null;
  applied_date: string | null;
}

export interface AnalyticsFilters {
  dateRange: AnalyticsDateRange;
  customFrom: string;
  customTo: string;
  status: ApplicationStatus | "All";
  source: JobSource | "All";
}

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilters = {
  dateRange: "all",
  customFrom: "",
  customTo: "",
  status: "All",
  source: "All",
};

export function hasActiveAnalyticsFilters(filters: AnalyticsFilters): boolean {
  return (
    filters.dateRange !== "all" ||
    filters.status !== "All" ||
    filters.source !== "All"
  );
}

export interface AnalyticsDateBounds {
  from: string | null;
  to: string | null;
  invalid: boolean;
}

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function parseAnalyticsDateKey(
  value: string | null | undefined
): number | null {
  if (!value) return null;
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const date = new Date(utcMs);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return utcMs;
}

export function isValidAnalyticsDateKey(
  value: string | null | undefined
): value is string {
  return parseAnalyticsDateKey(value) !== null;
}

function formatUtcDateKey(utcMs: number): string {
  const date = new Date(utcMs);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate()
  )}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const utcMs = parseAnalyticsDateKey(dateKey);
  if (utcMs === null) return dateKey;
  return formatUtcDateKey(utcMs + days * DAY_MS);
}

export function shiftMonthsFromDateKey(
  dateKey: string,
  months: number
): string {
  const utcMs = parseAnalyticsDateKey(dateKey);
  if (utcMs === null) return dateKey;

  const date = new Date(utcMs);
  const targetMonthIndex = date.getUTCMonth() + months;
  const daysInTargetMonth = new Date(
    Date.UTC(date.getUTCFullYear(), targetMonthIndex + 1, 0)
  ).getUTCDate();
  const targetDay = Math.min(date.getUTCDate(), daysInTargetMonth);

  return formatUtcDateKey(
    Date.UTC(date.getUTCFullYear(), targetMonthIndex, targetDay)
  );
}

function startOfWeekMonday(dateKey: string): string {
  const utcMs = parseAnalyticsDateKey(dateKey);
  if (utcMs === null) return dateKey;

  const weekday = new Date(utcMs).getUTCDay();
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDaysToDateKey(dateKey, offset);
}

export function resolveAnalyticsDateBounds(
  filters: Pick<AnalyticsFilters, "dateRange" | "customFrom" | "customTo">,
  todayKey: string
): AnalyticsDateBounds {
  if (filters.dateRange === "all") {
    return { from: null, to: null, invalid: false };
  }

  if (filters.dateRange === "custom") {
    const fromRaw = filters.customFrom.trim();
    const toRaw = filters.customTo.trim();
    const fromValid = fromRaw === "" || isValidAnalyticsDateKey(fromRaw);
    const toValid = toRaw === "" || isValidAnalyticsDateKey(toRaw);

    if (!fromValid || !toValid) {
      return { from: null, to: null, invalid: true };
    }

    const from = fromRaw || null;
    const to = toRaw || null;
    if (from && to && from > to) {
      return { from, to, invalid: true };
    }

    return { from, to, invalid: false };
  }

  if (!isValidAnalyticsDateKey(todayKey)) {
    return { from: null, to: null, invalid: true };
  }

  if (filters.dateRange === "last30") {
    return {
      from: addDaysToDateKey(todayKey, -29),
      to: todayKey,
      invalid: false,
    };
  }

  if (filters.dateRange === "last3m") {
    return {
      from: shiftMonthsFromDateKey(todayKey, -3),
      to: todayKey,
      invalid: false,
    };
  }

  return {
    from: shiftMonthsFromDateKey(todayKey, -6),
    to: todayKey,
    invalid: false,
  };
}

export function filterAnalyticsApplications(
  records: AnalyticsApplicationRecord[],
  filters: Pick<AnalyticsFilters, "status" | "source">,
  bounds: AnalyticsDateBounds
): AnalyticsApplicationRecord[] {
  if (bounds.invalid) return [];

  return records.filter((record) => {
    if (filters.status !== "All" && record.status !== filters.status) {
      return false;
    }

    if (
      filters.source !== "All" &&
      normalizeAnalyticsLabel(record.source) !== filters.source
    ) {
      return false;
    }

    if (bounds.from || bounds.to) {
      if (!isValidAnalyticsDateKey(record.applied_date)) {
        return false;
      }
      if (bounds.from && record.applied_date < bounds.from) {
        return false;
      }
      if (bounds.to && record.applied_date > bounds.to) {
        return false;
      }
    }

    return true;
  });
}

const ACTIVE_STATUSES: readonly ApplicationStatus[] = [
  "Applied",
  "Screening",
  "Assessment",
  "Interview",
  "Offering",
];

const RESPONSE_STATUSES: readonly ApplicationStatus[] = [
  "Screening",
  "Assessment",
  "Interview",
  "Offering",
  "Accepted",
  "Rejected",
];

export interface AnalyticsSummary {
  total: number;
  active: number;
  accepted: number;
  rejected: number;
  withdrawn: number;
  respondedCount: number;
  eligibleCount: number;
  responseRate: number | null;
}

export function computeAnalyticsSummary(
  records: AnalyticsApplicationRecord[]
): AnalyticsSummary {
  const counts = new Map<ApplicationStatus, number>();
  for (const status of APPLICATION_STATUSES) {
    counts.set(status, 0);
  }

  for (const record of records) {
    if (counts.has(record.status)) {
      counts.set(record.status, (counts.get(record.status) ?? 0) + 1);
    }
  }

  const countStatuses = (statuses: readonly ApplicationStatus[]) =>
    statuses.reduce((sum, status) => sum + (counts.get(status) ?? 0), 0);

  const total = records.length;
  const withdrawn = counts.get("Withdrawn") ?? 0;
  const respondedCount = countStatuses(RESPONSE_STATUSES);
  const eligibleCount = total - withdrawn;

  return {
    total,
    active: countStatuses(ACTIVE_STATUSES),
    accepted: counts.get("Accepted") ?? 0,
    rejected: counts.get("Rejected") ?? 0,
    withdrawn,
    respondedCount,
    eligibleCount,
    responseRate:
      eligibleCount > 0 ? (respondedCount / eligibleCount) * 100 : null,
  };
}

export interface StatusFunnelDatum {
  status: ApplicationStatus;
  count: number;
  percentage: number;
}

export function computeStatusFunnel(
  records: AnalyticsApplicationRecord[]
): StatusFunnelDatum[] {
  const counts = new Map<ApplicationStatus, number>();
  for (const status of APPLICATION_STATUSES) {
    counts.set(status, 0);
  }

  for (const record of records) {
    if (counts.has(record.status)) {
      counts.set(record.status, (counts.get(record.status) ?? 0) + 1);
    }
  }

  const total = records.length;
  return APPLICATION_STATUSES.map((status) => {
    const count = counts.get(status) ?? 0;
    return {
      status,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    };
  });
}

export type OutcomeKey = "active" | "accepted" | "rejected" | "withdrawn";

export interface OutcomeDatum {
  key: OutcomeKey;
  label: string;
  count: number;
  percentage: number;
}

export function computeOutcomeBreakdown(
  summary: AnalyticsSummary
): OutcomeDatum[] {
  const outcomes: Array<{ key: OutcomeKey; label: string; count: number }> = [
    { key: "active", label: "Active", count: summary.active },
    { key: "accepted", label: "Accepted", count: summary.accepted },
    { key: "rejected", label: "Rejected", count: summary.rejected },
    { key: "withdrawn", label: "Withdrawn", count: summary.withdrawn },
  ];

  return outcomes.map((outcome) => ({
    ...outcome,
    percentage:
      summary.total > 0 ? (outcome.count / summary.total) * 100 : 0,
  }));
}

export interface DistributionDatum {
  label: string;
  count: number;
  percentage: number;
}

export function normalizeAnalyticsLabel(
  value: string | null | undefined
): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "Unspecified";
}

export function computeDistribution(
  records: AnalyticsApplicationRecord[],
  selector: (record: AnalyticsApplicationRecord) => string | null | undefined
): DistributionDatum[] {
  if (records.length === 0) return [];

  const counts = new Map<string, number>();
  for (const record of records) {
    const label = normalizeAnalyticsLabel(selector(record));
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([label, count]) => ({
      label,
      count,
      percentage: (count / records.length) * 100,
    }))
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label)
    );
}

export function computeSourceDistribution(
  records: AnalyticsApplicationRecord[]
): DistributionDatum[] {
  return computeDistribution(records, (record) => record.source);
}

export function computeEmploymentTypeDistribution(
  records: AnalyticsApplicationRecord[]
): DistributionDatum[] {
  return computeDistribution(records, (record) => record.employment_type);
}

export type TrendGrouping = "week" | "month";

export interface TrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  count: number;
}

export interface ApplicationTrendResult {
  grouping: TrendGrouping;
  points: TrendPoint[];
  includedCount: number;
  undatedCount: number;
}

function formatDateLabel(
  dateKey: string,
  options: Intl.DateTimeFormatOptions
): string {
  const utcMs = parseAnalyticsDateKey(dateKey);
  if (utcMs === null) return dateKey;
  return new Intl.DateTimeFormat(undefined, {
    ...options,
    timeZone: "UTC",
  }).format(new Date(utcMs));
}

function formatWeekAxisLabel(dateKey: string, includeYear: boolean): string {
  return formatDateLabel(dateKey, {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "2-digit" } : {}),
  });
}

function formatWeekRangeLabel(dateKey: string): string {
  const endKey = addDaysToDateKey(dateKey, 6);
  const options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  };
  return `${formatDateLabel(dateKey, options)} – ${formatDateLabel(
    endKey,
    options
  )}`;
}

function formatMonthAxisLabel(monthKey: string, includeYear: boolean): string {
  return formatDateLabel(`${monthKey}-01`, {
    month: "short",
    ...(includeYear ? { year: "2-digit" } : {}),
  });
}

function formatMonthFullLabel(monthKey: string): string {
  return formatDateLabel(`${monthKey}-01`, {
    month: "long",
    year: "numeric",
  });
}

export function computeApplicationTrends(
  records: AnalyticsApplicationRecord[],
  filters: Pick<AnalyticsFilters, "dateRange">,
  bounds: AnalyticsDateBounds
): ApplicationTrendResult {
  const datedRecords = records.filter(
    (
      record
    ): record is AnalyticsApplicationRecord & { applied_date: string } =>
      isValidAnalyticsDateKey(record.applied_date)
  );
  const undatedCount = records.length - datedRecords.length;

  if (datedRecords.length === 0) {
    return {
      grouping:
        filters.dateRange === "last30" || filters.dateRange === "last3m"
          ? "week"
          : "month",
      points: [],
      includedCount: 0,
      undatedCount,
    };
  }

  const dates = datedRecords
    .map((record) => record.applied_date)
    .sort((left, right) => left.localeCompare(right));
  const minDate = dates[0];
  const maxDate = dates[dates.length - 1];

  let rangeStart = bounds.from ?? minDate;
  let rangeEnd = bounds.to ?? maxDate;
  const startMs = parseAnalyticsDateKey(rangeStart);
  const endMs = parseAnalyticsDateKey(rangeEnd);

  if (startMs === null || endMs === null || startMs > endMs) {
    rangeStart = minDate;
    rangeEnd = maxDate;
  }

  const effectiveStartMs = parseAnalyticsDateKey(rangeStart) ?? 0;
  const effectiveEndMs = parseAnalyticsDateKey(rangeEnd) ?? 0;
  const grouping: TrendGrouping =
    (effectiveEndMs - effectiveStartMs) / DAY_MS <= 92 ? "week" : "month";

  const bucketCounts = new Map<string, number>();

  if (grouping === "week") {
    for (
      let cursor = startOfWeekMonday(rangeStart);
      cursor <= rangeEnd;
      cursor = addDaysToDateKey(cursor, 7)
    ) {
      bucketCounts.set(cursor, 0);
    }

    for (const record of datedRecords) {
      const key = startOfWeekMonday(record.applied_date);
      if (bucketCounts.has(key)) {
        bucketCounts.set(key, (bucketCounts.get(key) ?? 0) + 1);
      }
    }
  } else {
    const endMonthKey = rangeEnd.slice(0, 7);
    let monthKey = rangeStart.slice(0, 7);
    while (true) {
      bucketCounts.set(monthKey, 0);
      if (monthKey === endMonthKey) break;
      monthKey = shiftMonthsFromDateKey(`${monthKey}-01`, 1).slice(0, 7);
    }

    for (const record of datedRecords) {
      const key = record.applied_date.slice(0, 7);
      if (bucketCounts.has(key)) {
        bucketCounts.set(key, (bucketCounts.get(key) ?? 0) + 1);
      }
    }
  }

  const spansMultipleYears =
    rangeStart.slice(0, 4) !== rangeEnd.slice(0, 4);

  const points = Array.from(bucketCounts.entries()).map(([key, count]) => {
    if (grouping === "week") {
      return {
        key,
        label: formatWeekAxisLabel(key, spansMultipleYears),
        fullLabel: formatWeekRangeLabel(key),
        count,
      };
    }
    return {
      key,
      label: formatMonthAxisLabel(key, spansMultipleYears),
      fullLabel: formatMonthFullLabel(key),
      count,
    };
  });

  return {
    grouping,
    points,
    includedCount: points.reduce((sum, point) => sum + point.count, 0),
    undatedCount,
  };
}

export function formatAnalyticsPercentage(value: number): string {
  if (!Number.isFinite(value)) return "0%";
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
}
