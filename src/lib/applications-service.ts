import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ApplicationMethod,
  ApplicationStatus,
  EmploymentType,
  JobSource,
  Priority,
  WorkModel,
} from "@/types/application";
import type { DbApplication, DbApplicationEvent } from "@/types/database";

export interface ApplicationInput {
  role: string;
  company: string;
  location: string | null;
  employment_type: EmploymentType;
  work_model: WorkModel;
  priority: Priority;
  source: JobSource;
  method: ApplicationMethod;
  status: ApplicationStatus;
  applied_date: string;
  next_step: string | null;
  job_url: string | null;
  notes: string | null;
}

export async function listApplications(
  supabase: SupabaseClient
): Promise<DbApplication[]> {
  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbApplication[] | null) ?? [];
}

export async function listApplicationEvents(
  supabase: SupabaseClient,
  applicationId: number
): Promise<DbApplicationEvent[]> {
  const { data, error } = await supabase
    .from("application_events")
    .select("*")
    .eq("application_id", applicationId)
    .order("occurred_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbApplicationEvent[] | null) ?? [];
}

export async function createApplication(
  supabase: SupabaseClient,
  userId: string,
  input: ApplicationInput
): Promise<DbApplication> {
  const { data, error } = await supabase
    .from("applications")
    .insert({
      user_id: userId,
      role: input.role,
      company: input.company,
      location: input.location,
      employment_type: input.employment_type,
      work_model: input.work_model,
      priority: input.priority,
      source: input.source,
      method: input.method,
      status: input.status,
      applied_date: input.applied_date,
      next_step: input.next_step,
      job_url: input.job_url,
      notes: input.notes,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create application.");
  }

  const created = data as DbApplication;

  await supabase.from("application_events").insert({
    application_id: created.id,
    user_id: userId,
    event_type: "applied",
    title: `Applied for ${created.role}`,
    description: `${created.company} · Status: ${created.status}`,
  });

  return created;
}

export async function updateApplication(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number,
  input: ApplicationInput,
  previous?: DbApplication
): Promise<DbApplication> {
  const { data, error } = await supabase
    .from("applications")
    .update({
      role: input.role,
      company: input.company,
      location: input.location,
      employment_type: input.employment_type,
      work_model: input.work_model,
      priority: input.priority,
      source: input.source,
      method: input.method,
      status: input.status,
      applied_date: input.applied_date,
      next_step: input.next_step,
      job_url: input.job_url,
      notes: input.notes,
    })
    .eq("id", applicationId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update application.");
  }

  const updated = data as DbApplication;

  let eventType: DbApplicationEvent["event_type"] = "update";
  let title = `Updated ${updated.role} at ${updated.company}`;
  const details: string[] = [];

  if (previous && previous.status !== updated.status) {
    details.push(`Status: ${previous.status} → ${updated.status}`);
    if (updated.status === "Interview") eventType = "interview";
    else if (updated.status === "Assessment") eventType = "assessment";
    else if (updated.status === "Offering") eventType = "offer";
    title = `Changed status to ${updated.status}`;
  }

  await supabase.from("application_events").insert({
    application_id: updated.id,
    user_id: userId,
    event_type: eventType,
    title,
    description:
      details.length > 0
        ? details.join(" · ")
        : `${updated.company} · ${updated.role}`,
  });

  return updated;
}

export async function updateApplicationStatus(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number,
  status: ApplicationStatus,
  previousStatus?: ApplicationStatus
): Promise<DbApplication> {
  let fromStatus = previousStatus;

  if (!fromStatus) {
    const { data: existing, error: fetchError } = await supabase
      .from("applications")
      .select("status")
      .eq("id", applicationId)
      .eq("user_id", userId)
      .single();

    if (fetchError || !existing) {
      throw new Error(fetchError?.message ?? "Application not found.");
    }

    fromStatus = (existing as Pick<DbApplication, "status">).status;
  }

  const { data, error } = await supabase
    .from("applications")
    .update({ status })
    .eq("id", applicationId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update application status.");
  }

  const updated = data as DbApplication;

  let eventType: DbApplicationEvent["event_type"] = "update";
  if (status === "Interview") eventType = "interview";
  else if (status === "Assessment") eventType = "assessment";
  else if (status === "Offering") eventType = "offer";

  const { error: eventError } = await supabase
    .from("application_events")
    .insert({
      application_id: updated.id,
      user_id: userId,
      event_type: eventType,
      title: `Changed status to ${updated.status}`,
      description: `Status: ${fromStatus} → ${updated.status}`,
    });

  if (eventError) {
    throw new Error(
      `Status updated, but failed to record activity: ${eventError.message}`
    );
  }

  return updated;
}

export async function deleteApplication(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number
): Promise<void> {
  const { error } = await supabase
    .from("applications")
    .delete()
    .eq("id", applicationId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export interface JobDetailsInput {
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  raw_description: string;
  requirements: string[];
  benefits: string[];
  skills: string[];
}

export async function findDuplicateApplication(
  supabase: SupabaseClient,
  userId: string,
  company: string,
  role: string,
  jobUrl: string | null
): Promise<DbApplication | null> {
  if (jobUrl) {
    const { data: byUrl } = await supabase
      .from("applications")
      .select("*")
      .eq("user_id", userId)
      .eq("job_url", jobUrl)
      .limit(1);

    if (byUrl && byUrl.length > 0) {
      return byUrl[0] as DbApplication;
    }
  }

  const { data: byRoleCompany } = await supabase
    .from("applications")
    .select("*")
    .eq("user_id", userId)
    .ilike("company", company.trim())
    .ilike("role", role.trim())
    .limit(1);

  if (byRoleCompany && byRoleCompany.length > 0) {
    return byRoleCompany[0] as DbApplication;
  }

  return null;
}

export async function saveJobDetails(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number,
  details: JobDetailsInput
): Promise<void> {
  const { error } = await supabase.from("job_details").insert({
    application_id: applicationId,
    user_id: userId,
    salary_min: details.salary_min,
    salary_max: details.salary_max,
    salary_currency: details.salary_currency,
    raw_description: details.raw_description,
    requirements: details.requirements,
    benefits: details.benefits,
    skills: details.skills,
  });

  if (error) {
    throw new Error(error.message);
  }
}
