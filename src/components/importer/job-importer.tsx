"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Link2,
  Loader2,
  LogIn,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { PawPrintIcon } from "@/components/cat-decor";
import {
  createApplication,
  findDuplicateApplication,
  saveJobDetails,
} from "@/lib/applications-service";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  APPLICATION_METHODS,
  EMPLOYMENT_TYPES,
  JOB_SOURCES,
  PRIORITIES,
  WORK_MODELS,
  type ApplicationMethod,
  type EmploymentType,
  type JobSource,
  type Priority,
  type WorkModel,
} from "@/types/application";
import type { ExtractedJobData } from "@/types/importer";

type InputMode = "url" | "text";

function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function JobImporter() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();

  // Step 1: Input state
  const [mode, setMode] = useState<InputMode>("url");
  const [urlInput, setUrlInput] = useState("");
  const [textInput, setTextInput] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [urlBlockedNotice, setUrlBlockedNotice] = useState<string | null>(null);

  // Step 2: Editable preview state
  const [previewReady, setPreviewReady] = useState(false);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [employmentType, setEmploymentType] =
    useState<EmploymentType>("Full-time");
  const [workModel, setWorkModel] = useState<WorkModel>("Not Specified");
  const [source, setSource] = useState<JobSource>("Other");
  const [method, setMethod] = useState<ApplicationMethod>("Company Website");
  const [priority, setPriority] = useState<Priority>("Medium");
  const [appliedDate, setAppliedDate] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [salaryCurrency, setSalaryCurrency] = useState("IDR");
  const [summary, setSummary] = useState("");
  const [responsibilitiesText, setResponsibilitiesText] = useState("");
  const [requirementsText, setRequirementsText] = useState("");
  const [qualificationsText, setQualificationsText] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [benefitsText, setBenefitsText] = useState("");
  const [rawDescription, setRawDescription] = useState("");

  // Save state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAppId, setSavedAppId] = useState<number | null>(null);

  const populatePreview = (data: ExtractedJobData) => {
    setCompany(data.company ?? "");
    setRole(data.role ?? "");
    setLocation(data.location ?? "");
    setEmploymentType(data.employment_type ?? "Full-time");
    setWorkModel(data.work_model ?? "Not Specified");
    setSource(data.source ?? "Other");
    setMethod("Company Website");
    setPriority("Medium");
    setAppliedDate(getTodayDate());
    setJobUrl(data.job_url ?? urlInput.trim());
    setNextStep("");
    setSalaryMin(data.salary_min !== null ? String(data.salary_min) : "");
    setSalaryMax(data.salary_max !== null ? String(data.salary_max) : "");
    setSalaryCurrency(data.salary_currency ?? "IDR");
    setSummary(data.summary ?? "");
    setResponsibilitiesText(data.responsibilities.join("\n"));
    setRequirementsText(data.requirements.join("\n"));
    setQualificationsText(data.qualifications.join("\n"));
    setSkillsText(data.skills.join(", "));
    setBenefitsText(data.benefits.join("\n"));
    setRawDescription(data.raw_description);
    setPreviewReady(true);
    setSaveError(null);
    setSavedAppId(null);
  };

  const handleExtract = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setExtractError(null);
    setUrlBlockedNotice(null);
    setSavedAppId(null);

    if (mode === "url") {
      const trimmed = urlInput.trim();
      if (!trimmed || !isValidHttpUrl(trimmed)) {
        setExtractError("Please enter a valid http:// or https:// job URL.");
        return;
      }
    } else if (textInput.trim().length < 40) {
      setExtractError(
        "Please paste at least 40 characters of the job description."
      );
      return;
    }

    setIsExtracting(true);
    try {
      const res = await fetch("/api/importer/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          url: urlInput.trim() || undefined,
          text: mode === "text" ? textInput.trim() : undefined,
        }),
      });

      const payload = (await res.json()) as {
        data?: ExtractedJobData;
        error?: string;
        code?: string;
      };

      if (!res.ok || !payload.data) {
        if (payload.code === "URL_RETRIEVAL_BLOCKED") {
          setUrlBlockedNotice(
            payload.error ??
              "This URL could not be retrieved automatically. Please paste the job description below."
          );
          setMode("text");
          return;
        }
        setExtractError(payload.error ?? "Failed to extract job details.");
        return;
      }

      populatePreview(payload.data);
    } catch {
      setExtractError("Network error while contacting the extraction service.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaveError(null);

    if (!user) {
      setSaveError("You must be signed in to save this application.");
      return;
    }
    if (!company.trim()) {
      setSaveError("Company name is required before saving.");
      return;
    }
    if (!role.trim()) {
      setSaveError("Position / role title is required before saving.");
      return;
    }
    if (!appliedDate) {
      setSaveError("Applied date is required.");
      return;
    }
    const trimmedUrl = jobUrl.trim();
    if (trimmedUrl && !isValidHttpUrl(trimmedUrl)) {
      setSaveError("Job URL must start with http:// or https://.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setSaveError("Supabase is not configured.");
      return;
    }

    setIsSaving(true);
    try {
      const duplicate = await findDuplicateApplication(
        supabase,
        user.id,
        company.trim(),
        role.trim(),
        trimmedUrl || null
      );

      if (duplicate) {
        setSaveError(
          `A matching application already exists (#${duplicate.id}: ${duplicate.role} at ${duplicate.company}). Duplicate records are not allowed.`
        );
        return;
      }

      const responsibilities = splitLines(responsibilitiesText);
      const noteParts: string[] = [];
      if (summary.trim()) noteParts.push(`Summary:\n${summary.trim()}`);
      if (responsibilities.length > 0) {
        noteParts.push(
          `Responsibilities:\n${responsibilities.map((r) => `- ${r}`).join("\n")}`
        );
      }

      const created = await createApplication(supabase, user.id, {
        role: role.trim(),
        company: company.trim(),
        location: location.trim() || null,
        employment_type: employmentType,
        work_model: workModel,
        priority,
        source,
        method,
        status: "Applied",
        applied_date: appliedDate,
        next_step: nextStep.trim() || null,
        job_url: trimmedUrl || null,
        notes: noteParts.length > 0 ? noteParts.join("\n\n") : null,
      });

      const combinedRequirements = [
        ...splitLines(requirementsText),
        ...splitLines(qualificationsText),
      ];
      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const benefits = splitLines(benefitsText);

      const parsedMin = salaryMin.trim() ? Number(salaryMin.trim()) : null;
      const parsedMax = salaryMax.trim() ? Number(salaryMax.trim()) : null;

      await saveJobDetails(supabase, user.id, created.id, {
        salary_min:
          parsedMin !== null && Number.isFinite(parsedMin)
            ? Math.round(parsedMin)
            : null,
        salary_max:
          parsedMax !== null && Number.isFinite(parsedMax)
            ? Math.round(parsedMax)
            : null,
        salary_currency: salaryCurrency.trim() || "IDR",
        raw_description: rawDescription,
        requirements: combinedRequirements,
        benefits,
        skills,
      });

      setSavedAppId(created.id);
      setPreviewReady(false);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to save imported job."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const resetAll = () => {
    setPreviewReady(false);
    setExtractError(null);
    setUrlBlockedNotice(null);
    setSaveError(null);
    setSavedAppId(null);
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
        Checking your session...
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <AlertCircle className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Supabase Configuration Required
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Configure your Supabase credentials in{" "}
          <code className="rounded bg-muted px-1 py-0.5">.env.local</code> to
          use the AI Job Importer.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <Sparkles className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to use the AI Job Importer
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Import job postings from a public URL or pasted text, review the
          extracted details, and save directly to your private tracker.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
          >
            <LogIn className="h-4 w-4" />
            Sign In
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2.5 text-sm font-semibold text-cat-text hover:bg-cat-peach/50"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            AI Job Importer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Extract structured job details from a public URL or pasted job
            description using Gemini.
          </p>
        </div>
        {previewReady && (
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-cat-text shadow-xs hover:bg-cat-peach/40 sm:text-sm"
          >
            <RotateCcw className="h-4 w-4" />
            Start Over
          </button>
        )}
      </div>

      {/* Saved Success Banner */}
      {savedAppId !== null && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-cat-sage bg-cat-sage/45 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-cat-brown" />
            <div>
              <p className="text-sm font-bold text-cat-text">
                Imported and saved as Application #{savedAppId}
              </p>
              <p className="text-xs text-muted-foreground">
                Both the application record and full job details were saved to
                your Supabase workspace.
              </p>
            </div>
          </div>
          <Link
            href="/applications"
            className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-cat-orange px-3.5 py-2 text-xs font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
          >
            View Applications
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Step 1: Input Form */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap gap-2 border-b border-border pb-4">
          <button
            type="button"
            onClick={() => {
              setMode("url");
              setExtractError(null);
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
              mode === "url"
                ? "bg-cat-peach/80 text-cat-text shadow-xs"
                : "text-muted-foreground hover:bg-cat-cream hover:text-cat-text"
            )}
          >
            <Link2 className="h-4 w-4" />
            Import from URL
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("text");
              setExtractError(null);
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
              mode === "text"
                ? "bg-cat-peach/80 text-cat-text shadow-xs"
                : "text-muted-foreground hover:bg-cat-cream hover:text-cat-text"
            )}
          >
            <ClipboardPaste className="h-4 w-4" />
            Paste Job Description
          </button>
        </div>

        <form onSubmit={handleExtract} className="mt-5 space-y-4" noValidate>
          {urlBlockedNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-cat-orange/50 bg-cat-yellow/40 p-3.5 text-xs font-medium text-cat-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-cat-brown" />
              <span>{urlBlockedNotice}</span>
            </div>
          )}

          {extractError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3.5 text-xs font-medium text-cat-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>{extractError}</span>
            </div>
          )}

          {mode === "url" ? (
            <div className="space-y-1.5">
              <label htmlFor="import-url" className={labelClass}>
                Public Job Posting URL
              </label>
              <input
                id="import-url"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://company.com/careers/frontend-engineer"
                disabled={isExtracting}
                className={inputClass}
              />
              <p className="text-xs text-muted-foreground">
                Works best on publicly accessible job pages. If a site requires
                login or blocks automated access, you can paste the job
                description directly.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="import-optional-url" className={labelClass}>
                  Original Job URL (Optional)
                </label>
                <input
                  id="import-optional-url"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://..."
                  disabled={isExtracting}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="import-text" className={labelClass}>
                  Job Description Text *
                </label>
                <textarea
                  id="import-text"
                  rows={7}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Paste the full job posting text here..."
                  disabled={isExtracting}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isExtracting}
              className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-5 py-2.5 text-sm font-bold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90 disabled:opacity-60"
            >
              {isExtracting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isExtracting
                ? "Extracting with Gemini..."
                : "Extract Job Details"}
            </button>
          </div>
        </form>
      </section>

      {/* Step 2: Editable Preview Form */}
      {previewReady && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
          <div className="border-b border-border pb-4">
            <h2 className="font-display text-xl font-extrabold text-cat-text">
              Review & Confirm Extracted Details
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Fields not found in the posting remain blank. Review and complete
              any missing details before saving.
            </p>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-5" noValidate>
            {saveError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3.5 text-xs font-medium text-cat-text"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="prev-company" className={labelClass}>
                  Company *
                </label>
                <input
                  id="prev-company"
                  type="text"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-role" className={labelClass}>
                  Position / Role *
                </label>
                <input
                  id="prev-role"
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-location" className={labelClass}>
                  Location
                </label>
                <input
                  id="prev-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-employment" className={labelClass}>
                  Employment Type
                </label>
                <select
                  id="prev-employment"
                  value={employmentType}
                  onChange={(e) =>
                    setEmploymentType(e.target.value as EmploymentType)
                  }
                  disabled={isSaving}
                  className={inputClass}
                >
                  {EMPLOYMENT_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-work-model" className={labelClass}>
                  Work Model
                </label>
                <select
                  id="prev-work-model"
                  value={workModel}
                  onChange={(e) => setWorkModel(e.target.value as WorkModel)}
                  disabled={isSaving}
                  className={inputClass}
                >
                  {WORK_MODELS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-source" className={labelClass}>
                  Job Source
                </label>
                <select
                  id="prev-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value as JobSource)}
                  disabled={isSaving}
                  className={inputClass}
                >
                  {JOB_SOURCES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-method" className={labelClass}>
                  Application Method
                </label>
                <select
                  id="prev-method"
                  value={method}
                  onChange={(e) =>
                    setMethod(e.target.value as ApplicationMethod)
                  }
                  disabled={isSaving}
                  className={inputClass}
                >
                  {APPLICATION_METHODS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-priority" className={labelClass}>
                  Priority
                </label>
                <select
                  id="prev-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  disabled={isSaving}
                  className={inputClass}
                >
                  {PRIORITIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-date" className={labelClass}>
                  Applied Date *
                </label>
                <input
                  id="prev-date"
                  type="date"
                  required
                  value={appliedDate}
                  onChange={(e) => setAppliedDate(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="prev-url" className={labelClass}>
                  Original URL
                </label>
                <input
                  id="prev-url"
                  type="url"
                  value={jobUrl}
                  onChange={(e) => setJobUrl(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prev-next-step" className={labelClass}>
                  Next Step
                </label>
                <input
                  id="prev-next-step"
                  type="text"
                  value={nextStep}
                  onChange={(e) => setNextStep(e.target.value)}
                  placeholder="e.g. Tailor resume & submit"
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Salary */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="prev-sal-min" className={labelClass}>
                  Salary Min
                </label>
                <input
                  id="prev-sal-min"
                  type="number"
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                  placeholder="Not specified"
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prev-sal-max" className={labelClass}>
                  Salary Max
                </label>
                <input
                  id="prev-sal-max"
                  type="number"
                  value={salaryMax}
                  onChange={(e) => setSalaryMax(e.target.value)}
                  placeholder="Not specified"
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prev-sal-cur" className={labelClass}>
                  Currency
                </label>
                <input
                  id="prev-sal-cur"
                  type="text"
                  value={salaryCurrency}
                  onChange={(e) => setSalaryCurrency(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prev-skills" className={labelClass}>
                Required / Preferred Skills (comma-separated)
              </label>
              <input
                id="prev-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="TypeScript, React, Next.js"
                disabled={isSaving}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prev-summary" className={labelClass}>
                Job Description Summary
              </label>
              <textarea
                id="prev-summary"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                disabled={isSaving}
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="prev-resp" className={labelClass}>
                  Responsibilities (one per line)
                </label>
                <textarea
                  id="prev-resp"
                  rows={4}
                  value={responsibilitiesText}
                  onChange={(e) => setResponsibilitiesText(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prev-req" className={labelClass}>
                  Requirements (one per line)
                </label>
                <textarea
                  id="prev-req"
                  rows={4}
                  value={requirementsText}
                  onChange={(e) => setRequirementsText(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prev-qual" className={labelClass}>
                  Qualifications (one per line)
                </label>
                <textarea
                  id="prev-qual"
                  rows={4}
                  value={qualificationsText}
                  onChange={(e) => setQualificationsText(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="prev-benefits" className={labelClass}>
                  Benefits (one per line)
                </label>
                <textarea
                  id="prev-benefits"
                  rows={4}
                  value={benefitsText}
                  onChange={(e) => setBenefitsText(e.target.value)}
                  disabled={isSaving}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prev-raw" className={labelClass}>
                Original Job Description (Preserved)
              </label>
              <textarea
                id="prev-raw"
                rows={4}
                readOnly
                value={rawDescription}
                className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={resetAll}
                disabled={isSaving}
                className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-cat-text hover:bg-muted disabled:opacity-60"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-5 py-2.5 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90 disabled:opacity-60"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSaving ? "Saving to Supabase..." : "Save Application"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
