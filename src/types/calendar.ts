export const CALENDAR_EVENT_CATEGORIES = [
  "Interview",
  "Assessment",
  "Follow-up",
  "Application Deadline",
  "Other",
] as const;

export type CalendarEventCategory =
  (typeof CALENDAR_EVENT_CATEGORIES)[number];

export type CalendarEventStatus = "completed" | "overdue" | "upcoming";
