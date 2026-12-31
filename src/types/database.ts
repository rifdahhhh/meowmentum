import type {
  ApplicationMethod,
  ApplicationStatus,
  EmploymentType,
  JobSource,
  Priority,
  WorkModel,
} from "@/types/application";
import type { CalendarEventCategory } from "@/types/calendar";
import type { DocumentCategory } from "@/types/document";

export interface DbApplication {
  id: number;
  user_id: string;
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
  created_at: string;
  updated_at: string;
}

export interface DbJobDetails {
  id: string;
  application_id: number;
  user_id: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  raw_description: string | null;
  requirements: string[];
  benefits: string[];
  skills: string[];
  contact_name: string | null;
  contact_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbApplicationEvent {
  id: string;
  application_id: number;
  user_id: string;
  event_type: "applied" | "interview" | "assessment" | "offer" | "update" | "note";
  title: string;
  description: string | null;
  occurred_at: string;
  created_at: string;
}

export interface DbDocument {
  id: string;
  user_id: string;
  application_id: number | null;
  title: string;
  document_type: DocumentCategory;
  description: string | null;
  file_name: string | null;
  file_url: string | null;
  storage_path: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  is_default_cv: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbApplicationDocument {
  application_id: number;
  document_id: string;
  user_id: string;
  created_at: string;
}

export interface DbCalendarEvent {
  id: string;
  user_id: string;
  application_id: number | null;
  title: string;
  category: CalendarEventCategory;
  starts_at: string;
  ends_at: string | null;
  location_or_link: string | null;
  notes: string | null;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbUserPreferences {
  user_id: string;
  display_name: string | null;
  default_work_model: WorkModel;
  default_priority: Priority;
  preferred_currency: string;
  email_reminders: boolean;
  weekly_goal: number;
  target_positions: string[];
  preferred_locations: string[];
  employment_types: EmploymentType[];
  work_models: WorkModel[];
  reminder_interviews: boolean;
  reminder_assessments: boolean;
  reminder_deadlines: boolean;
  reminder_follow_ups: boolean;
  created_at: string;
  updated_at: string;
}
