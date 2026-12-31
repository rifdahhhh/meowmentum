import {
  EMPLOYMENT_TYPES,
  type EmploymentType,
  type WorkModel,
} from "@/types/application";
import type { DbUserPreferences } from "@/types/database";

export const PREFERRED_WORK_MODEL_VALUES = [
  "WFH",
  "Hybrid",
  "WFO",
] as const;

export type PreferredWorkModel =
  (typeof PREFERRED_WORK_MODEL_VALUES)[number];

export const WORK_MODEL_OPTIONS: ReadonlyArray<{
  value: PreferredWorkModel;
  label: string;
}> = [
  { value: "WFH", label: "Remote" },
  { value: "Hybrid", label: "Hybrid" },
  { value: "WFO", label: "On-site" },
];

export const REMINDER_CATEGORY_OPTIONS: ReadonlyArray<{
  key:
    | "reminder_interviews"
    | "reminder_assessments"
    | "reminder_deadlines"
    | "reminder_follow_ups";
  label: string;
  description: string;
}> = [
  {
    key: "reminder_interviews",
    label: "Interviews",
    description: "Remind me about scheduled interview rounds.",
  },
  {
    key: "reminder_assessments",
    label: "Assessments",
    description: "Remind me about tests and take-home assessments.",
  },
  {
    key: "reminder_deadlines",
    label: "Application Deadlines",
    description: "Remind me before application and task deadlines.",
  },
  {
    key: "reminder_follow_ups",
    label: "Follow-ups",
    description: "Remind me to follow up after an application update.",
  },
];

export function isEmploymentType(value: string): value is EmploymentType {
  return EMPLOYMENT_TYPES.includes(value as EmploymentType);
}

export function isPreferredWorkModel(
  value: string
): value is PreferredWorkModel {
  return PREFERRED_WORK_MODEL_VALUES.includes(value as PreferredWorkModel);
}

export function sanitizeStringList(
  values: readonly string[] | null | undefined
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawValue of values ?? []) {
    const value = rawValue.trim();
    if (!value) continue;
    const key = value.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }

  return result;
}

export function addUniqueStringItem(
  values: readonly string[],
  rawValue: string
): string[] {
  const value = rawValue.trim();
  if (!value) return [...values];
  if (values.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())) {
    return [...values];
  }
  return [...values, value];
}

export function normalizeEmploymentTypes(
  values: readonly string[] | null | undefined
): EmploymentType[] {
  const selected = new Set(
    (values ?? []).filter((value): value is EmploymentType =>
      isEmploymentType(value)
    )
  );
  return EMPLOYMENT_TYPES.filter((type) => selected.has(type));
}

export function normalizeWorkModels(
  values: readonly string[] | null | undefined
): PreferredWorkModel[] {
  const selected = new Set(
    (values ?? []).filter((value): value is PreferredWorkModel =>
      isPreferredWorkModel(value)
    )
  );
  return PREFERRED_WORK_MODEL_VALUES.filter((model) => selected.has(model));
}

export function normalizeUserPreferences(
  preferences: DbUserPreferences
): DbUserPreferences {
  return {
    ...preferences,
    display_name: preferences.display_name?.trim() || null,
    target_positions: sanitizeStringList(preferences.target_positions),
    preferred_locations: sanitizeStringList(preferences.preferred_locations),
    employment_types: normalizeEmploymentTypes(preferences.employment_types),
    work_models: normalizeWorkModels(preferences.work_models),
    reminder_interviews: Boolean(preferences.reminder_interviews),
    reminder_assessments: Boolean(preferences.reminder_assessments),
    reminder_deadlines: Boolean(preferences.reminder_deadlines),
    reminder_follow_ups: Boolean(preferences.reminder_follow_ups),
  };
}

export function createDefaultUserPreferences(
  userId: string,
  now = new Date().toISOString()
): DbUserPreferences {
  return {
    user_id: userId,
    display_name: null,
    default_work_model: "Not Specified" as WorkModel,
    default_priority: "Medium",
    preferred_currency: "IDR",
    email_reminders: true,
    weekly_goal: 5,
    target_positions: [],
    preferred_locations: [],
    employment_types: [],
    work_models: [],
    reminder_interviews: true,
    reminder_assessments: true,
    reminder_deadlines: true,
    reminder_follow_ups: true,
    created_at: now,
    updated_at: now,
  };
}
