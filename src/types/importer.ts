import type {
  EmploymentType,
  JobSource,
  WorkModel,
} from "@/types/application";

export interface ExtractedJobData {
  company: string | null;
  role: string | null;
  employment_type: EmploymentType | null;
  work_model: WorkModel | null;
  location: string | null;
  source: JobSource | null;
  job_url: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  summary: string | null;
  responsibilities: string[];
  requirements: string[];
  qualifications: string[];
  skills: string[];
  benefits: string[];
  raw_description: string;
}
