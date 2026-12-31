"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BriefcaseBusiness,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Video,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { CalendarEventFormModal } from "@/components/calendar/calendar-event-form-modal";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import {
  buildMonthGrid,
  formatEventDateTime,
  formatEventTime,
  formatFullDate,
  formatMonthLabel,
  getEventStatus,
  getHttpUrl,
  getLocalDateKey,
  getLocalDateKeyFromIso,
  type MonthCursor,
} from "@/lib/calendar";
import {
  deleteCalendarEvent,
  listCalendarApplications,
  listCalendarEvents,
  setCalendarEventCompleted,
} from "@/lib/calendar-service";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  CALENDAR_EVENT_CATEGORIES,
  type CalendarEventCategory,
  type CalendarEventStatus,
} from "@/types/calendar";
import type { DbApplication, DbCalendarEvent } from "@/types/database";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const CATEGORY_BADGE_STYLES: Record<CalendarEventCategory, string> = {
  Interview: "bg-cat-orange/25 text-cat-text",
  Assessment: "bg-cat-yellow/75 text-cat-text",
  "Follow-up": "bg-cat-sage/75 text-cat-text",
  "Application Deadline": "bg-cat-pink/80 text-cat-text",
  Other: "bg-muted text-cat-text",
};

const CATEGORY_DOT_STYLES: Record<CalendarEventCategory, string> = {
  Interview: "bg-cat-orange",
  Assessment: "bg-cat-yellow ring-1 ring-cat-brown/30",
  "Follow-up": "bg-cat-sage",
  "Application Deadline": "bg-destructive",
  Other: "bg-cat-brown/70",
};

const STATUS_BADGE_STYLES: Record<CalendarEventStatus, string> = {
  completed: "bg-cat-sage/70 text-cat-text",
  overdue: "bg-cat-pink/85 text-cat-text",
  upcoming: "bg-cat-yellow/75 text-cat-text",
};

const STATUS_LABELS: Record<CalendarEventStatus, string> = {
  completed: "Completed",
  overdue: "Overdue",
  upcoming: "Upcoming",
};

function sortEventsByStart(rows: DbCalendarEvent[]): DbCalendarEvent[] {
  return [...rows].sort(
    (left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at)
  );
}

interface CalendarClock {
  nowMs: number;
  todayKey: string;
  year: number;
  month: number;
}

export function CalendarManager() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();

  const [events, setEvents] = useState<DbCalendarEvent[]>([]);
  const [applications, setApplications] = useState<DbApplication[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [clock, setClock] = useState<CalendarClock | null>(null);

  const [viewDate, setViewDate] = useState<MonthCursor | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<DbCalendarEvent | null>(
    null
  );
  const [formDateKey, setFormDateKey] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchCalendarData = useCallback(async () => {
    if (!user || !isConfigured) return;
    const supabase = createClient();
    if (!supabase) return;

    setIsLoading(true);
    setLoadError(null);
    try {
      const [eventRows, applicationRows] = await Promise.all([
        listCalendarEvents(supabase, user.id),
        listCalendarApplications(supabase),
      ]);
      setEvents(sortEventsByStart(eventRows));
      setApplications(applicationRows);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load calendar events."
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
          setEvents([]);
          setApplications([]);
          setLoadError(null);
        }
      });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) void fetchCalendarData();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, fetchCalendarData]);

  useEffect(() => {
    let active = true;

    const syncClock = () => {
      if (!active) return;
      const now = new Date();
      setClock({
        nowMs: now.getTime(),
        todayKey: getLocalDateKey(now),
        year: now.getFullYear(),
        month: now.getMonth(),
      });
    };

    Promise.resolve().then(syncClock);
    const intervalId = window.setInterval(syncClock, 60_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, DbCalendarEvent[]>();
    for (const event of events) {
      const dateKey = getLocalDateKeyFromIso(event.starts_at);
      const current = map.get(dateKey) ?? [];
      current.push(event);
      map.set(dateKey, current);
    }
    return map;
  }, [events]);

  const applicationMap = useMemo(
    () => new Map(applications.map((application) => [application.id, application])),
    [applications]
  );

  const nowMs = clock?.nowMs ?? 0;
  const todayKey = clock?.todayKey ?? "";
  const calendarYear = viewDate?.year ?? clock?.year ?? 0;
  const calendarMonth = viewDate?.month ?? clock?.month ?? 0;
  const activeSelectedDateKey = selectedDateKey ?? clock?.todayKey ?? "";

  const calendarDays = useMemo(
    () => buildMonthGrid(calendarYear, calendarMonth),
    [calendarYear, calendarMonth]
  );

  const selectedDayEvents = activeSelectedDateKey
    ? eventsByDate.get(activeSelectedDateKey) ?? []
    : [];

  const overdueEvents = events
    .filter(
      (event) =>
        !event.is_completed && Date.parse(event.starts_at) < nowMs
    )
    .sort((left, right) => Date.parse(right.starts_at) - Date.parse(left.starts_at));

  const upcomingEvents = events
    .filter(
      (event) =>
        !event.is_completed && Date.parse(event.starts_at) >= nowMs
    )
    .sort((left, right) => Date.parse(left.starts_at) - Date.parse(right.starts_at));

  const changeMonth = (offset: number) => {
    const next = new Date(calendarYear, calendarMonth + offset, 1);
    setViewDate({ year: next.getFullYear(), month: next.getMonth() });
  };

  const goToToday = () => {
    if (!clock) return;
    setViewDate({
      year: clock.year,
      month: clock.month,
    });
    setSelectedDateKey(clock.todayKey);
  };

  const handleSelectDay = (dayDate: Date, dateKey: string) => {
    setSelectedDateKey(dateKey);
    if (
      dayDate.getFullYear() !== calendarYear ||
      dayDate.getMonth() !== calendarMonth
    ) {
      setViewDate({
        year: dayDate.getFullYear(),
        month: dayDate.getMonth(),
      });
    }
  };

  const handleSelectEventDate = (event: DbCalendarEvent) => {
    const eventDate = new Date(event.starts_at);
    setViewDate({
      year: eventDate.getFullYear(),
      month: eventDate.getMonth(),
    });
    setSelectedDateKey(getLocalDateKey(eventDate));
  };

  const handleOpenAdd = (dateKey: string) => {
    setEditingEvent(null);
    setFormDateKey(dateKey);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (event: DbCalendarEvent) => {
    setEditingEvent(event);
    setFormDateKey(getLocalDateKeyFromIso(event.starts_at));
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmDeleteId(null);
    setIsFormOpen(true);
  };

  const handleSaved = async (savedEvent: DbCalendarEvent) => {
    const wasEditing = editingEvent !== null;
    setEvents((previous) =>
      sortEventsByStart(
        wasEditing
          ? previous.map((item) =>
              item.id === savedEvent.id ? savedEvent : item
            )
          : [...previous, savedEvent]
      )
    );
    setIsFormOpen(false);
    setEditingEvent(null);
    setErrorMessage(null);

    const savedDate = new Date(savedEvent.starts_at);
    setViewDate({
      year: savedDate.getFullYear(),
      month: savedDate.getMonth(),
    });
    setSelectedDateKey(getLocalDateKey(savedDate));
    setSuccessMessage(
      wasEditing
        ? `Updated "${savedEvent.title}".`
        : `Added "${savedEvent.title}" to your calendar.`
    );
  };

  const handleToggleCompleted = async (event: DbCalendarEvent) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) {
      setErrorMessage("Supabase is not configured.");
      return;
    }

    setTogglingId(event.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await setCalendarEventCompleted(
        supabase,
        user.id,
        event.id,
        !event.is_completed
      );
      setEvents((previous) =>
        sortEventsByStart(
          previous.map((item) => (item.id === updated.id ? updated : item))
        )
      );
      setSuccessMessage(
        updated.is_completed
          ? `Marked "${updated.title}" as completed.`
          : `Reopened "${updated.title}".`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to update event completion."
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (event: DbCalendarEvent) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) {
      setErrorMessage("Supabase is not configured.");
      return;
    }

    setDeletingId(event.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmDeleteId(null);
    try {
      await deleteCalendarEvent(supabase, user.id, event.id);
      setEvents((previous) =>
        previous.filter((item) => item.id !== event.id)
      );
      setSuccessMessage(`Deleted "${event.title}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete event."
      );
    } finally {
      setDeletingId(null);
    }
  };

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
          with your Supabase project URL and anon key to manage live calendar
          events.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <CalendarDays className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to manage your calendar
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Interviews, assessments, deadlines, and follow-ups are private and
          protected by Row Level Security.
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track interviews, assessments, follow-ups, and deadlines (
            {events.length} event{events.length === 1 ? "" : "s"}).
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenAdd(activeSelectedDateKey)}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90"
        >
          <Plus className="h-4 w-4" />
          Add Event
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-destructive/30 bg-cat-pink/50 px-4 py-3 text-xs font-medium text-cat-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-cat-sage bg-cat-sage/45 px-4 py-3 text-xs font-medium text-cat-text"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-cat-brown" />
          <span>{successMessage}</span>
        </div>
      )}

      {loadError && events.length === 0 ? (
        <div className="rounded-2xl border border-destructive/30 bg-cat-pink/25 p-8 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-destructive" />
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            Could not load calendar events
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void fetchCalendarData()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-cat-text hover:bg-cat-peach/40"
          >
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      ) : isLoading || !clock ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
          Gathering your calendar...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
            <section
              aria-label="Monthly calendar"
              className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-cat-text sm:text-xl">
                  {formatMonthLabel({
                    year: calendarYear,
                    month: calendarMonth,
                  })}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => changeMonth(-1)}
                    aria-label="Previous month"
                    className="rounded-lg border border-border bg-card p-1.5 text-cat-text hover:bg-cat-peach/40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goToToday}
                    className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-peach/40"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => changeMonth(1)}
                    aria-label="Next month"
                    className="rounded-lg border border-border bg-card p-1.5 text-cat-text hover:bg-cat-peach/40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-1.5">
                {WEEKDAY_LABELS.map((label, index) => (
                  <div
                    key={`${label}-${index}`}
                    className="px-1 pb-1 text-center text-[10px] font-bold uppercase tracking-wide text-muted-foreground sm:text-xs"
                  >
                    <span className="sm:hidden">{label.slice(0, 1)}</span>
                    <span className="hidden sm:inline">{label}</span>
                  </div>
                ))}

                {calendarDays.map((day) => {
                  const dayEvents = eventsByDate.get(day.dateKey) ?? [];
                  const isSelected = day.dateKey === activeSelectedDateKey;
                  const isToday = day.dateKey === todayKey;
                  const hasOverdue = dayEvents.some(
                    (event) =>
                      !event.is_completed &&
                      Date.parse(event.starts_at) < nowMs
                  );

                  return (
                    <button
                      key={day.dateKey}
                      type="button"
                      onClick={() => handleSelectDay(day.date, day.dateKey)}
                      aria-pressed={isSelected}
                      aria-label={`${formatFullDate(day.dateKey)}${
                        dayEvents.length > 0
                          ? `, ${dayEvents.length} event${
                              dayEvents.length === 1 ? "" : "s"
                            }`
                          : ""
                      }`}
                      className={cn(
                        "flex min-h-[62px] flex-col items-start justify-between rounded-xl border p-1.5 text-left transition-colors sm:min-h-[90px] sm:p-2",
                        day.isCurrentMonth
                          ? "bg-card"
                          : "bg-cat-cream/35 text-muted-foreground/60",
                        isSelected
                          ? "border-cat-orange bg-cat-peach/40 ring-2 ring-cat-orange/30"
                          : "border-border/80 hover:border-cat-orange/50 hover:bg-cat-cream/55",
                        hasOverdue && !isSelected && "bg-cat-pink/25"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold sm:text-sm",
                          isToday && "bg-cat-orange text-cat-text"
                        )}
                      >
                        {day.dayNumber}
                      </span>

                      <div className="flex flex-wrap items-center gap-1">
                        {dayEvents.slice(0, 3).map((event) => (
                          <span
                            key={event.id}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2",
                              event.is_completed
                                ? "bg-muted-foreground/35"
                                : CATEGORY_DOT_STYLES[event.category],
                              !event.is_completed &&
                                Date.parse(event.starts_at) < nowMs &&
                                "ring-2 ring-destructive/30"
                            )}
                          />
                        ))}
                        {dayEvents.length > 3 && (
                          <span className="text-[9px] font-semibold text-muted-foreground">
                            +{dayEvents.length - 3}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                {CALENDAR_EVENT_CATEGORIES.map((category) => (
                  <span key={category} className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        CATEGORY_DOT_STYLES[category]
                      )}
                    />
                    {category}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/35" />
                  Completed
                </span>
              </div>
            </section>

            <section
              aria-label="Selected date events"
              className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-cat-text">
                    {formatFullDate(activeSelectedDateKey)}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {selectedDayEvents.length === 0
                      ? "No events scheduled for this day."
                      : `${selectedDayEvents.length} event${
                          selectedDayEvents.length === 1 ? "" : "s"
                        } on this day`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAdd(activeSelectedDateKey)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-cat-cream px-3 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-peach/40"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Add on this day
                </button>
              </div>

              {selectedDayEvents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CalendarDays className="h-8 w-8 text-cat-peach" />
                  <p className="mt-2 text-sm font-semibold text-cat-text">
                    Nothing scheduled
                  </p>
                  <p className="mt-0.5 max-w-sm text-xs text-muted-foreground">
                    Select another date or add an event for this day to keep
                    your application timeline on track.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {selectedDayEvents.map((event) => {
                    const status = getEventStatus(event, nowMs);
                    const linkedApplication =
                      event.application_id !== null
                        ? applicationMap.get(event.application_id) ?? null
                        : null;
                    const meetingUrl = getHttpUrl(event.location_or_link);
                    const isToggling = togglingId === event.id;
                    const isDeleting = deletingId === event.id;

                    return (
                      <li
                        key={event.id}
                        className={cn(
                          "rounded-xl border p-4",
                          status === "overdue"
                            ? "border-destructive/30 bg-cat-pink/20"
                            : status === "completed"
                              ? "border-border bg-cat-cream/40"
                              : "border-border bg-cat-cream/60"
                        )}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                  CATEGORY_BADGE_STYLES[event.category]
                                )}
                              >
                                {event.category}
                              </span>
                              <span
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                                  STATUS_BADGE_STYLES[status]
                                )}
                              >
                                {STATUS_LABELS[status]}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cat-brown">
                                <Clock className="h-3.5 w-3.5" />
                                {formatEventTime(event.starts_at)}
                              </span>
                            </div>

                            <h3
                              className={cn(
                                "font-display text-base font-bold text-cat-text",
                                status === "completed" &&
                                  "line-through decoration-cat-brown/40"
                              )}
                            >
                              {event.title}
                            </h3>

                            {linkedApplication && (
                              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                                <BriefcaseBusiness className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cat-brown" />
                                <span>
                                  {linkedApplication.role} at{" "}
                                  {linkedApplication.company}
                                </span>
                              </p>
                            )}

                            {event.location_or_link && (
                              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                                {meetingUrl ? (
                                  <Video className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cat-brown" />
                                ) : (
                                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cat-brown" />
                                )}
                                {meetingUrl ? (
                                  <a
                                    href={meetingUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="break-all font-medium text-cat-brown underline underline-offset-2 hover:text-cat-text"
                                  >
                                    {event.location_or_link}
                                  </a>
                                ) : (
                                  <span className="break-words">
                                    {event.location_or_link}
                                  </span>
                                )}
                              </p>
                            )}

                            {event.notes && (
                              <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                                {event.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleToggleCompleted(event)}
                              disabled={isToggling || isDeleting}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-60",
                                event.is_completed
                                  ? "border-cat-sage bg-cat-sage/40 text-cat-text hover:bg-cat-sage/60"
                                  : "border-border bg-card text-cat-text hover:bg-cat-peach/40"
                              )}
                            >
                              {isToggling ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : event.is_completed ? (
                                <RotateCcw className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {event.is_completed
                                ? "Mark Incomplete"
                                : "Mark Complete"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(event)}
                              disabled={isDeleting}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-semibold text-cat-text hover:bg-cat-peach/40 disabled:opacity-60"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>

                            {confirmDeleteId === event.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(event)}
                                  disabled={isDeleting}
                                  className="inline-flex items-center gap-1 rounded-lg bg-destructive px-2.5 py-1.5 text-[11px] font-bold text-destructive-foreground disabled:opacity-60"
                                >
                                  {isDeleting && (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  )}
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={isDeleting}
                                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold text-cat-text disabled:opacity-60"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(event.id)}
                                disabled={isToggling}
                                className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 bg-cat-pink/40 px-2.5 py-1.5 text-[11px] font-semibold text-cat-text hover:bg-cat-pink/70 disabled:opacity-60"
                              >
                                <Trash2 className="h-3 w-3 text-destructive" />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            {overdueEvents.length > 0 && (
              <section
                aria-label="Overdue events"
                className="rounded-2xl border border-destructive/30 bg-cat-pink/20 p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-cat-text">
                    <AlertCircle className="h-4 w-4 text-destructive" />
                    Overdue
                  </h2>
                  <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-bold text-cat-text">
                    {overdueEvents.length}
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {overdueEvents.map((event) => {
                    const linkedApplication =
                      event.application_id !== null
                        ? applicationMap.get(event.application_id) ?? null
                        : null;
                    return (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() => handleSelectEventDate(event)}
                        className="w-full rounded-xl border border-destructive/25 bg-card/85 p-3 text-left transition-colors hover:bg-cat-pink/30"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-2 text-xs font-bold text-cat-text">
                            {event.title}
                          </span>
                          <span className="shrink-0 rounded-full bg-cat-pink/85 px-2 py-0.5 text-[10px] font-bold text-cat-text">
                            Overdue
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatEventDateTime(event.starts_at)}
                        </p>
                        {linkedApplication && (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {linkedApplication.role} at{" "}
                            {linkedApplication.company}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <section
              aria-label="Upcoming events"
              className="rounded-2xl border border-border bg-card p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-cat-text">
                  <CalendarDays className="h-4 w-4 text-cat-orange" />
                  Upcoming Events
                </h2>
                <span className="rounded-full bg-cat-peach/70 px-2 py-0.5 text-[11px] font-bold text-cat-text">
                  {upcomingEvents.length}
                </span>
              </div>

              {upcomingEvents.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-border bg-cat-cream/50 p-4 text-center">
                  <CatMascotLogo className="mx-auto h-9 w-9" />
                  <p className="mt-1.5 text-xs font-semibold text-cat-text">
                    Nothing here yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Every small step counts. Add an interview, deadline, or
                    follow-up to see it here.
                  </p>
                </div>
              ) : (
                <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
                  {upcomingEvents.map((event) => {
                    const linkedApplication =
                      event.application_id !== null
                        ? applicationMap.get(event.application_id) ?? null
                        : null;
                    return (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() => handleSelectEventDate(event)}
                        className="w-full rounded-xl border border-border bg-cat-cream/55 p-3 text-left transition-colors hover:border-cat-orange/50 hover:bg-cat-peach/35"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-2 text-xs font-bold text-cat-text">
                            {event.title}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              CATEGORY_BADGE_STYLES[event.category]
                            )}
                          >
                            {event.category}
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatEventDateTime(event.starts_at)}
                        </p>
                        {linkedApplication && (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {linkedApplication.role} at{" "}
                            {linkedApplication.company}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {isFormOpen && (
        <CalendarEventFormModal
          key={editingEvent ? editingEvent.id : `new-${formDateKey}`}
          userId={user.id}
          initialEvent={editingEvent}
          applications={applications}
          defaultDateKey={formDateKey}
          onClose={() => {
            setIsFormOpen(false);
            setEditingEvent(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
