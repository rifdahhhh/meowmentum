import type { SupabaseClient } from "@supabase/supabase-js";
import { listApplications } from "@/lib/applications-service";
import { validateCalendarEventInput } from "@/lib/calendar";
import type { CalendarEventCategory } from "@/types/calendar";
import type { DbApplication, DbCalendarEvent } from "@/types/database";

export interface CalendarEventInput {
  title: string;
  category: CalendarEventCategory;
  starts_at: string;
  location_or_link: string | null;
  notes: string | null;
  is_completed: boolean;
  application_id: number | null;
}

function normalizeInput(input: CalendarEventInput): CalendarEventInput {
  const title = input.title.trim();
  const locationOrLink = input.location_or_link?.trim() || null;
  const notes = input.notes?.trim() || null;

  const validationError = validateCalendarEventInput({
    title,
    category: input.category,
    starts_at: input.starts_at,
    location_or_link: locationOrLink,
  });

  if (validationError) {
    throw new Error(validationError);
  }

  return {
    title,
    category: input.category,
    starts_at: new Date(input.starts_at).toISOString(),
    location_or_link: locationOrLink,
    notes,
    is_completed: input.is_completed,
    application_id: input.application_id,
  };
}

async function assertApplicationOwnership(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number | null
): Promise<void> {
  if (applicationId === null) return;

  const { data, error } = await supabase
    .from("applications")
    .select("id")
    .eq("id", applicationId)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    throw new Error("Selected application was not found.");
  }
}

export async function listCalendarEvents(
  supabase: SupabaseClient,
  userId: string
): Promise<DbCalendarEvent[]> {
  const { data, error } = await supabase
    .from("calendar_events")
    .select("*")
    .eq("user_id", userId)
    .order("starts_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbCalendarEvent[] | null) ?? [];
}

export async function listCalendarApplications(
  supabase: SupabaseClient
): Promise<DbApplication[]> {
  return listApplications(supabase);
}

export async function createCalendarEvent(
  supabase: SupabaseClient,
  userId: string,
  rawInput: CalendarEventInput
): Promise<DbCalendarEvent> {
  const input = normalizeInput(rawInput);
  await assertApplicationOwnership(supabase, userId, input.application_id);

  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      user_id: userId,
      application_id: input.application_id,
      title: input.title,
      category: input.category,
      starts_at: input.starts_at,
      location_or_link: input.location_or_link,
      notes: input.notes,
      is_completed: input.is_completed,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create event.");
  }

  return data as DbCalendarEvent;
}

export async function updateCalendarEvent(
  supabase: SupabaseClient,
  userId: string,
  eventId: string,
  rawInput: CalendarEventInput
): Promise<DbCalendarEvent> {
  const input = normalizeInput(rawInput);
  await assertApplicationOwnership(supabase, userId, input.application_id);

  const { data, error } = await supabase
    .from("calendar_events")
    .update({
      application_id: input.application_id,
      title: input.title,
      category: input.category,
      starts_at: input.starts_at,
      location_or_link: input.location_or_link,
      notes: input.notes,
      is_completed: input.is_completed,
    })
    .eq("id", eventId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update event.");
  }

  return data as DbCalendarEvent;
}

export async function setCalendarEventCompleted(
  supabase: SupabaseClient,
  userId: string,
  eventId: string,
  isCompleted: boolean
): Promise<DbCalendarEvent> {
  const { data, error } = await supabase
    .from("calendar_events")
    .update({ is_completed: isCompleted })
    .eq("id", eventId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update event completion.");
  }

  return data as DbCalendarEvent;
}

export async function deleteCalendarEvent(
  supabase: SupabaseClient,
  userId: string,
  eventId: string
): Promise<void> {
  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", eventId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}
