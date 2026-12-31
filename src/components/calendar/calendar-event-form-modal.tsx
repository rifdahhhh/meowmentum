"use client";

import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Loader2, X } from "lucide-react";
import {
  combineLocalDateAndTime,
  getLocalDateKeyFromIso,
  getLocalTimeValueFromIso,
  isValidDateKey,
  isValidTimeValue,
  validateLocationOrLink,
} from "@/lib/calendar";
import {
  createCalendarEvent,
  updateCalendarEvent,
} from "@/lib/calendar-service";
import { createClient } from "@/lib/supabase/client";
import {
  CALENDAR_EVENT_CATEGORIES,
  type CalendarEventCategory,
} from "@/types/calendar";
import type { DbApplication, DbCalendarEvent } from "@/types/database";

interface CalendarEventFormModalProps {
  userId: string;
  initialEvent: DbCalendarEvent | null;
  applications: DbApplication[];
  defaultDateKey: string;
  onClose: () => void;
  onSaved: (event: DbCalendarEvent) => void | Promise<void>;
}

export function CalendarEventFormModal({
  userId,
  initialEvent,
  applications,
  defaultDateKey,
  onClose,
  onSaved,
}: CalendarEventFormModalProps) {
  const isEditing = initialEvent !== null;

  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [category, setCategory] = useState<CalendarEventCategory>(
    initialEvent?.category ?? "Interview"
  );
  const [applicationId, setApplicationId] = useState(
    initialEvent?.application_id !== null &&
      initialEvent?.application_id !== undefined
      ? String(initialEvent.application_id)
      : ""
  );
  const [date, setDate] = useState(
    initialEvent
      ? getLocalDateKeyFromIso(initialEvent.starts_at)
      : defaultDateKey
  );
  const [time, setTime] = useState(
    initialEvent ? getLocalTimeValueFromIso(initialEvent.starts_at) : "09:00"
  );
  const [locationOrLink, setLocationOrLink] = useState(
    initialEvent?.location_or_link ?? ""
  );
  const [notes, setNotes] = useState(initialEvent?.notes ?? "");
  const [isCompleted, setIsCompleted] = useState(
    initialEvent?.is_completed ?? false
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setError(null);

    if (!title.trim()) {
      setError("Event title is required.");
      return;
    }
    if (!isValidDateKey(date)) {
      setError("Please choose a valid date.");
      return;
    }
    if (!isValidTimeValue(time)) {
      setError("Please choose a valid time.");
      return;
    }

    const locationError = validateLocationOrLink(locationOrLink);
    if (locationError) {
      setError(locationError);
      return;
    }

    const startsAt = combineLocalDateAndTime(date, time);
    if (!startsAt) {
      setError("Please choose a valid date and time.");
      return;
    }

    const parsedApplicationId =
      applicationId === "" ? null : Number(applicationId);
    if (
      parsedApplicationId !== null &&
      (!Number.isInteger(parsedApplicationId) || parsedApplicationId <= 0)
    ) {
      setError("Please choose a valid application.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    const input = {
      title: title.trim(),
      category,
      starts_at: startsAt,
      location_or_link: locationOrLink.trim() || null,
      notes: notes.trim() || null,
      is_completed: isCompleted,
      application_id: parsedApplicationId,
    };

    setIsSubmitting(true);
    try {
      const saved = initialEvent
        ? await updateCalendarEvent(
            supabase,
            userId,
            initialEvent.id,
            input
          )
        : await createCalendarEvent(supabase, userId, input);
      await onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save calendar event."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close event form backdrop"
        onClick={onClose}
        disabled={isSubmitting}
        className="fixed inset-0 bg-cat-text/40 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-event-form-title"
        className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2
              id="calendar-event-form-title"
              className="font-display text-xl font-extrabold text-cat-text"
            >
              {isEditing ? "Edit Event" : "Add Calendar Event"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isEditing
                ? "Update event details, linked application, or status."
                : "Schedule an interview, assessment, deadline, or follow-up."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close event form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3 text-xs font-medium text-cat-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="calendar-event-title" className={labelClass}>
              Event Title *
            </label>
            <input
              id="calendar-event-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Technical Interview with Engineering Lead"
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="calendar-event-category" className={labelClass}>
                Event Type
              </label>
              <select
                id="calendar-event-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as CalendarEventCategory)
                }
                disabled={isSubmitting}
                className={inputClass}
              >
                {CALENDAR_EVENT_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="calendar-event-application" className={labelClass}>
                Linked Application
              </label>
              <select
                id="calendar-event-application"
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
                disabled={isSubmitting}
                className={inputClass}
              >
                <option value="">No linked application</option>
                {applications.map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.role} at {application.company}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="calendar-event-date" className={labelClass}>
                Date *
              </label>
              <input
                id="calendar-event-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="calendar-event-time" className={labelClass}>
                Time *
              </label>
              <input
                id="calendar-event-time"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calendar-event-location" className={labelClass}>
              Location / Meeting Link
            </label>
            <input
              id="calendar-event-location"
              type="text"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
              placeholder="e.g. Zoom, Jakarta Office, or https://meet.google.com/..."
              disabled={isSubmitting}
              className={inputClass}
            />
            <p className="text-[11px] text-muted-foreground">
              Optional physical location or an http(s) meeting URL.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calendar-event-notes" className={labelClass}>
              Description
            </label>
            <textarea
              id="calendar-event-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Agenda, preparation notes, or contact details..."
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>

          <label
            htmlFor="calendar-event-completed"
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-cat-cream/60 p-3.5"
          >
            <input
              id="calendar-event-completed"
              type="checkbox"
              checked={isCompleted}
              onChange={(e) => setIsCompleted(e.target.checked)}
              disabled={isSubmitting}
              className="mt-0.5 h-4 w-4 rounded border-input accent-cat-orange"
            />
            <span>
              <span className="block text-sm font-semibold text-cat-text">
                Mark as completed
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Completed events stay visible on the calendar but are excluded
                from upcoming and overdue reminders.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-cat-text hover:bg-muted disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Add Event"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    globalThis.document.body
  );
}
