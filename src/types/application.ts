import type { CalendarEventCategory } from "@/types/calendar";

export const EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Internship",
  "Contract",
  "Management Trainee",
  "Freelance",
  "Other",
] as const;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const WORK_MODELS = ["WFO", "WFH", "Hybrid", "Not Specified"] as const;

export type WorkModel = (typeof WORK_MODELS)[number];

export const PRIORITIES = ["High", "Medium", "Low"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const JOB_SOURCES = [
  "LinkedIn",
  "JobStreet",
  "Glints",
  "Kalibrr",
  "MagangHub",
  "Company Website",
  "Referral",
  "Other",
] as const;

export type JobSource = (typeof JOB_SOURCES)[number];

export const APPLICATION_METHODS = [
  "Company Website",
  "Gmail / Email",
  "Google Form",
  "Job Portal",
  "WhatsApp",
  "Other",
] as const;

export type ApplicationMethod = (typeof APPLICATION_METHODS)[number];

export const APPLICATION_STATUSES = [
  "Applied",
  "Screening",
  "Assessment",
  "Interview",
  "Offering",
  "Accepted",
  "Rejected",
  "Withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface JobApplication {
  id: string;
  role: string;
  company: string;
  location: string;
  employmentType: EmploymentType;
  workModel: WorkModel;
  priority: Priority;
  source: JobSource;
  method: ApplicationMethod;
  status: ApplicationStatus;
  appliedDate: string;
  nextStep?: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  company: string;
  role: string;
  timestamp: string;
  type: "applied" | "interview" | "assessment" | "offer" | "update";
}

export interface UpcomingEvent {
  id: string;
  title: string;
  company: string;
  dateLabel: string;
  timeLabel: string;
  category: CalendarEventCategory;
}
