"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Loader2,
  LogIn,
  MapPin,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  APPLICATION_STATUSES,
  type ActivityItem,
  type ApplicationStatus,
  type JobApplication,
  type Priority,
  type UpcomingEvent,
} from "@/types/application";
import type {
  DbApplication,
  DbApplicationEvent,
  DbCalendarEvent,
} from "@/types/database";

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  Applied: "bg-muted text-cat-text",
  Screening: "bg-cat-yellow/70 text-cat-text",
  Assessment: "bg-cat-peach text-cat-text",
  Interview: "bg-cat-orange/25 text-cat-text",
  Offering: "bg-cat-sage/75 text-cat-text",
  Accepted: "bg-cat-brown/20 text-cat-text",
  Rejected: "bg-cat-pink/70 text-cat-text",
  Withdrawn: "bg-muted text-muted-foreground",
};

const PRIORITY_STYLES: Record<Priority, string> = {
  High: "bg-cat-pink/80 text-cat-text",
  Medium: "bg-cat-yellow/70 text-cat-text",
  Low: "bg-muted text-muted-foreground",
};

const ACTIVITY_DOT_STYLES: Record<ActivityItem["type"], string> = {
  interview: "bg-cat-orange",
  assessment: "bg-cat-yellow",
  applied: "bg-cat-brown",
  offer: "bg-cat-sage",
  update: "bg-cat-peach",
};

interface DashboardData {
  applications: JobApplication[];
  activities: ActivityItem[];
  upcomingEvents: UpcomingEvent[];
}

const MOTIVATIONAL_QUOTES = [
  "Every small step counts.",
  "Stay pawsitive!",
  "Progress, not purrfection.",
  "One paw at a time, one step closer.",
  "Your little steps matter.",
] as const;

function mapDbApplication(row: DbApplication): JobApplication {
  return {
    id: String(row.id),
    role: row.role,
    company: row.company,
    location: row.location?.trim() || "Location not specified",
    employmentType: row.employment_type,
    workModel: row.work_model,
    priority: row.priority,
    source: row.source,
    method: row.method,
    status: row.status,
    appliedDate: row.applied_date,
    nextStep: row.next_step ?? undefined,
  };
}

function mapDbEvent(
  row: DbApplicationEvent,
  applicationMap: Map<number, DbApplication>
): ActivityItem {
  const linkedApplication = applicationMap.get(row.application_id);
  const description = row.description?.trim() || "Application update";

  return {
    id: row.id,
    title: row.title,
    company: linkedApplication?.company ?? description,
    role: linkedApplication?.role ?? "General update",
    timestamp: new Date(row.occurred_at).toLocaleDateString(),
    type: row.event_type === "note" ? "update" : row.event_type,
  };
}

function mapDbCalendarEvent(row: DbCalendarEvent): UpcomingEvent {
  const start = new Date(row.starts_at);
  return {
    id: row.id,
    title: row.title,
    company: row.location_or_link ?? "Scheduled event",
    dateLabel: start.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
    timeLabel: start.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    }),
    category: row.category,
  };
}

function DashboardLoadingState() {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-cat-orange" />
        <span>Gathering your little progress...</span>
      </div>

      <div
        aria-hidden="true"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-border bg-card p-5 shadow-xs"
          >
            <div className="h-3 w-28 animate-pulse rounded bg-muted" />
            <div className="mt-3 h-8 w-16 animate-pulse rounded bg-muted" />
            <div className="mt-3 h-3 w-32 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-xs"
      >
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-xl bg-cat-cream"
            />
          ))}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="grid gap-6 xl:grid-cols-3"
      >
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-card shadow-xs xl:col-span-2" />
        <div className="h-64 animate-pulse rounded-2xl border border-border bg-card shadow-xs" />
      </div>
    </div>
  );
}

export function DashboardView() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setQuoteIndex(
        (currentIndex) => (currentIndex + 1) % MOTIVATIONAL_QUOTES.length
      );
    }, 10000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (!user || !isConfigured) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setData(null);
        setLoadError(null);
        setIsLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve().then(async () => {
      if (cancelled) return;
      const supabase = createClient();
      if (!supabase) {
        setLoadError("Supabase is not configured.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);
      setData(null);

      try {
        const [appsRes, eventsRes, calendarRes] = await Promise.all([
          supabase
            .from("applications")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("application_events")
            .select("*")
            .order("occurred_at", { ascending: false })
            .limit(6),
          supabase
            .from("calendar_events")
            .select("*")
            .eq("is_completed", false)
            .order("starts_at", { ascending: true })
            .limit(4),
        ]);

        if (cancelled) return;

        if (appsRes.error) {
          throw new Error(appsRes.error.message);
        }
        if (eventsRes.error) {
          throw new Error(eventsRes.error.message);
        }
        if (calendarRes.error) {
          throw new Error(calendarRes.error.message);
        }

        const dbApplications =
          (appsRes.data as DbApplication[] | null) ?? [];
        const applicationMap = new Map(
          dbApplications.map((application) => [application.id, application])
        );

        setData({
          applications: dbApplications.map(mapDbApplication),
          activities:
            ((eventsRes.data as DbApplicationEvent[] | null) ?? []).map(
              (row) => mapDbEvent(row, applicationMap)
            ),
          upcomingEvents:
            ((calendarRes.data as DbCalendarEvent[] | null) ?? []).map(
              mapDbCalendarEvent
            ),
        });
      } catch (err) {
        if (!cancelled) {
          setData(null);
          setLoadError(
            err instanceof Error
              ? err.message
              : "Failed to load dashboard data."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, refreshNonce]);

  function handleRefresh() {
    setData(null);
    setLoadError(null);
    setIsLoading(true);
    setRefreshNonce((value) => value + 1);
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
        <h1 className="mt-3 font-display text-xl font-bold text-cat-text">
          Supabase Configuration Required
        </h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Update <code className="rounded bg-muted px-1 py-0.5">.env.local</code>{" "}
          with your Supabase project URL and anon key to load live dashboard
          data.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <CatMascotLogo className="mx-auto h-14 w-14" />
        <h1 className="mt-3 font-display text-xl font-bold text-cat-text sm:text-2xl">
          Sign in to see your job hunt dashboard
        </h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Your applications, activity, and upcoming schedule are loaded live
          from your private workspace.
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

  const applications = data?.applications ?? [];
  const activities = data?.activities ?? [];
  const upcomingEvents = data?.upcomingEvents ?? [];
  const recentApplications = applications.slice(0, 5);
  const statusCounts = APPLICATION_STATUSES.map((status) => ({
    status,
    count: applications.filter((app) => app.status === status).length,
  }));
  const stats = [
    {
      label: "Total Applications",
      value: applications.length,
      note: "Synced from your workspace",
      icon: BriefcaseBusiness,
      badgeBg: "bg-cat-peach/80",
    },
    {
      label: "Active Interviews",
      value: applications.filter((app) => app.status === "Interview").length,
      note: "In interview status",
      icon: MessageSquareText,
      badgeBg: "bg-cat-yellow/80",
    },
    {
      label: "Assessments & Tests",
      value: applications.filter((app) => app.status === "Assessment").length,
      note: "In assessment status",
      icon: ClipboardCheck,
      badgeBg: "bg-cat-sage/80",
    },
    {
      label: "Active Roles",
      value: applications.filter(
        (app) =>
          app.status !== "Accepted" &&
          app.status !== "Rejected" &&
          app.status !== "Withdrawn"
      ).length,
      note: "Currently in progress",
      icon: TrendingUp,
      badgeBg: "bg-cat-pink/80",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-7">
        <PawPrintIcon className="pointer-events-none absolute -right-3 -top-3 h-28 w-28 rotate-12 text-cat-peach/45" />
        <PawPrintIcon className="pointer-events-none absolute bottom-2 right-24 hidden h-12 w-12 -rotate-12 text-cat-yellow/55 sm:block" />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <CatMascotLogo className="hidden h-14 w-14 shrink-0 sm:block" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cat-peach/70 px-3 py-0.5 text-xs font-semibold text-cat-text">
                  <PawPrintIcon className="h-3 w-3 text-cat-brown" />
                  Meowmentum Dashboard
                </span>
                {isLoading && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Syncing...
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
                Hello! Ready for another little step?
              </h1>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                {isLoading || !data
                  ? `Signed in as ${user.email ?? "your account"}. Gathering your little progress...`
                  : `Your little steps matter. Signed in as ${user.email ?? "your account"} — here is your live job search progress.`}
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cat-cream/85 px-3 py-1 text-xs font-semibold text-cat-brown">
                <Sparkles className="h-3.5 w-3.5 text-cat-orange" />
                <span aria-live="polite">{MOTIVATIONAL_QUOTES[quoteIndex]}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-cat-text transition-colors hover:bg-cat-peach/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              Refresh
            </button>
            <Link
              href="/importer"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2.5 text-sm font-semibold text-cat-text transition-colors hover:bg-cat-peach/50"
            >
              <Sparkles className="h-4 w-4 text-cat-orange" />
              Job Importer
            </Link>
            <Link
              href="/kanban"
              className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-semibold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90"
            >
              Open Kanban
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {loadError ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-cat-pink/25 p-8 text-center"
        >
          <AlertCircle className="mx-auto h-9 w-9 text-destructive" />
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            Could not load your dashboard
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {loadError}
          </p>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-cat-text hover:bg-cat-peach/40 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            Retry
          </button>
        </div>
      ) : isLoading || !data ? (
        <DashboardLoadingState />
      ) : (
        <>
          <section
            aria-label="Application statistics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-border bg-card p-5 shadow-xs transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {stat.label}
                      </p>
                      <p className="mt-2 font-display text-3xl font-extrabold text-cat-text">
                        {stat.value}
                      </p>
                    </div>
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-cat-text",
                        stat.badgeBg
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-medium text-muted-foreground">
                    {stat.note}
                  </p>
                </div>
              );
            })}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-cat-text">
                  Status Pipeline Snapshot
                </h2>
                <p className="text-xs text-muted-foreground">
                  Distribution of your tracked roles across application statuses
                </p>
              </div>
              <Link
                href="/applications"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-cat-brown hover:text-cat-text sm:mt-0"
              >
                View all applications
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
              {statusCounts.map(({ status, count }) => (
                <div
                  key={status}
                  className="rounded-xl border border-border/80 bg-cat-cream/65 px-3.5 py-3"
                >
                  <span
                    className={cn(
                      "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      STATUS_STYLES[status]
                    )}
                  >
                    {status}
                  </span>
                  <p className="mt-2 font-display text-2xl font-extrabold text-cat-text">
                    {count}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-3">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-cat-orange" />
                  <h2 className="font-display text-lg font-bold text-cat-text">
                    Recent Applications
                  </h2>
                </div>
                <Link
                  href="/applications"
                  className="text-xs font-semibold text-cat-brown hover:text-cat-text"
                >
                  See all
                </Link>
              </div>

              {recentApplications.length === 0 ? (
                <div className="mt-4 rounded-xl border border-border/80 bg-cat-cream/60 p-6 text-center">
                  <CatMascotLogo className="mx-auto h-12 w-12" />
                  <h3 className="mt-2 font-display text-base font-bold text-cat-text">
                    Nothing here yet
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                    Every great journey starts somewhere! Add your first
                    application to start tracking progress, interviews, and
                    follow-ups.
                  </p>
                  <Link
                    href="/applications"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
                  >
                    <BriefcaseBusiness className="h-4 w-4" />
                    Add First Application
                  </Link>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-border/80">
                  {recentApplications.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-display text-sm font-bold text-cat-text sm:text-base">
                            {app.role}
                          </h3>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              PRIORITY_STYLES[app.priority]
                            )}
                          >
                            {app.priority}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-medium text-cat-text/90">
                            {app.company}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {app.location} ({app.workModel})
                          </span>
                          <span>Applied {app.appliedDate}</span>
                        </div>
                        {app.nextStep && (
                          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-cat-brown">
                            <CheckCircle2 className="h-3.5 w-3.5 text-cat-orange" />
                            {app.nextStep}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            STATUS_STYLES[app.status]
                          )}
                        >
                          {app.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="space-y-6">
              <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-cat-orange" />
                  <h2 className="font-display text-lg font-bold text-cat-text">
                    Application Activity
                  </h2>
                </div>

                {activities.length === 0 ? (
                  <p className="mt-4 text-xs text-muted-foreground">
                    Nothing here yet. Every small step counts.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-4">
                    {activities.map((activity) => (
                      <li key={activity.id} className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-cat-cream",
                            ACTIVITY_DOT_STYLES[activity.type]
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-cat-text">
                            {activity.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {activity.company} · {activity.role}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                            {activity.timestamp}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-5 w-5 text-cat-orange" />
                    <h2 className="font-display text-lg font-bold text-cat-text">
                      Upcoming Purr-iorities
                    </h2>
                  </div>
                  <Link
                    href="/calendar"
                    className="text-xs font-semibold text-cat-brown hover:text-cat-text"
                  >
                    Calendar
                  </Link>
                </div>

                {upcomingEvents.length === 0 ? (
                  <p className="mt-4 text-xs text-muted-foreground">
                    Nothing here yet. Your calendar is cozy and clear.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {upcomingEvents.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-xl border border-border/80 bg-cat-cream/70 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-cat-peach/80 px-2.5 py-0.5 text-[11px] font-semibold text-cat-text">
                            {event.category}
                          </span>
                          <span className="text-xs font-semibold text-cat-brown">
                            {event.dateLabel} · {event.timeLabel}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-semibold text-cat-text">
                          {event.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {event.company}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
