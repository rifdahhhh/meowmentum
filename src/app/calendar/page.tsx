import type { Metadata } from "next";
import { CalendarManager } from "@/components/calendar/calendar-manager";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Keep interviews, assessments, deadlines, and follow-ups on track.",
};

export default function CalendarPage() {
  return <CalendarManager />;
}
