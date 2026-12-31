import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalyticsApplicationRecord } from "@/lib/analytics";

export async function listAnalyticsApplications(
  supabase: SupabaseClient
): Promise<AnalyticsApplicationRecord[]> {
  const { data, error } = await supabase
    .from("applications")
    .select("status, source, employment_type, applied_date");

  if (error) {
    throw new Error(error.message);
  }

  return (data as AnalyticsApplicationRecord[] | null) ?? [];
}
