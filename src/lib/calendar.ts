import {
  CALENDAR_EVENT_CATEGORIES,
  type CalendarEventCategory,
  type CalendarEventStatus,
} from "@/types/calendar";
import type { DbCalendarEvent } from "@/types/database";

export interface MonthCursor {
  year: number;
  month: number;
}

export interface CalendarDayCell {
  date: Date;
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function isCalendarEventCategory(
  value: string
): value is CalendarEventCategory {
  return CALENDAR_EVENT_CATEGORIES.includes(value as CalendarEventCategory);
}

export function getLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}`;
}

export function getLocalDateKeyFromIso(iso: string): string {
  return getLocalDateKey(new Date(iso));
}

export function getLocalTimeValueFromIso(iso: string): string {
  const date = new Date(iso);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function isValidDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isValidTimeValue(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return false;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function combineLocalDateAndTime(
  dateKey: string,
  timeValue: string
): string | null {
  if (!isValidDateKey(dateKey) || !isValidTimeValue(timeValue)) {
    return null;
  }

  const [year, month, day] = dateKey.split("-").map(Number);
  const [hours, minutes] = timeValue.split(":").map(Number);
  const date = new Date(year, month - 1, day, hours, minutes, 0, 0);

  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function buildMonthGrid(year: number, month: number): CalendarDayCell[] {
  const firstOfMonth = new Date(year, month, 1);
  const gridStart = new Date(
    firstOfMonth.getFullYear(),
    firstOfMonth.getMonth(),
    1 - firstOfMonth.getDay()
  );

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index
    );
    return {
      date,
      dateKey: getLocalDateKey(date),
      dayNumber: date.getDate(),
      isCurrentMonth:
        date.getMonth() === month && date.getFullYear() === year,
    };
  });
}

export function getEventStatus(
  event: Pick<DbCalendarEvent, "starts_at" | "is_completed">,
  nowMs: number
): CalendarEventStatus {
  if (event.is_completed) return "completed";
  return Date.parse(event.starts_at) < nowMs ? "overdue" : "upcoming";
}

export function validateLocationOrLink(
  value: string | null | undefined
): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;

  if (/^(https?:\/\/|www\.)/i.test(trimmed)) {
    try {
      const url = new URL(
        /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
      );
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return "Meeting link must start with http:// or https://.";
      }
    } catch {
      return "Meeting link must be a valid URL.";
    }
  }

  return null;
}

export function getHttpUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!/^(https?:\/\/|www\.)/i.test(trimmed)) return null;

  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export interface CalendarEventValidationInput {
  title: string;
  category: string;
  starts_at: string;
  location_or_link: string | null;
}

export function validateCalendarEventInput(
  input: CalendarEventValidationInput
): string | null {
  if (!input.title.trim()) return "Event title is required.";
  if (!isCalendarEventCategory(input.category)) {
    return "Please choose a valid event type.";
  }
  if (!input.starts_at || Number.isNaN(Date.parse(input.starts_at))) {
    return "A valid date and time is required.";
  }
  return validateLocationOrLink(input.location_or_link);
}

export function formatMonthLabel(cursor: MonthCursor): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(cursor.year, cursor.month, 1));
}

export function formatFullDate(dateKey: string): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parseLocalDateKey(dateKey));
}

export function formatEventTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatEventDateShort(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
}

export function formatEventDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
