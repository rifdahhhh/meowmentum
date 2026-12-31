import type { SupabaseClient } from "@supabase/supabase-js";
import type { DbUserPreferences } from "@/types/database";

export type UserPreferencesUpdate = Partial<
  Pick<
    DbUserPreferences,
    | "display_name"
    | "target_positions"
    | "preferred_locations"
    | "employment_types"
    | "work_models"
    | "reminder_interviews"
    | "reminder_assessments"
    | "reminder_deadlines"
    | "reminder_follow_ups"
  >
>;

export async function getUserPreferences(
  supabase: SupabaseClient,
  userId: string
): Promise<DbUserPreferences | null> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbUserPreferences | null) ?? null;
}

export async function saveUserPreferences(
  supabase: SupabaseClient,
  userId: string,
  update: UserPreferencesUpdate
): Promise<DbUserPreferences> {
  const { data, error } = await supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: userId,
        ...update,
      },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to save preferences.");
  }

  return data as DbUserPreferences;
}
