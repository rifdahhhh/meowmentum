"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { ApplicationDocumentsSection } from "@/components/documents/application-documents-section";
import type { ApplicationInput } from "@/lib/applications-service";
import {
  APPLICATION_METHODS,
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  JOB_SOURCES,
  PRIORITIES,
  WORK_MODELS,
  type ApplicationMethod,
  type ApplicationStatus,
  type EmploymentType,
  type JobSource,
  type Priority,
  type WorkModel,
} from "@/types/application";
import type { DbApplication } from "@/types/database";

interface ApplicationFormModalProps {
  isOpen: boolean;
  userId: string;
  initialData: DbApplication | null;
  onClose: () => void;
  onSubmit: (input: ApplicationInput, documentIds: string[]) => Promise<void>;
}

function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function ApplicationFormModal({
  isOpen,
  userId,
  initialData,
  onClose,
  onSubmit,
}: ApplicationFormModalProps) {
  const isEditing = initialData !== null;

  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [employmentType, setEmploymentType] =
    useState<EmploymentType>("Full-time");
  const [workModel, setWorkModel] = useState<WorkModel>("Not Specified");
  const [priority, setPriority] = useState<Priority>("Medium");
  const [source, setSource] = useState<JobSource>("LinkedIn");
  const [method, setMethod] = useState<ApplicationMethod>("Company Website");
  const [status, setStatus] = useState<ApplicationStatus>("Applied");
  const [appliedDate, setAppliedDate] = useState(getTodayDate());
  const [nextStep, setNextStep] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSelectedDocumentIds([]);
    if (initialData) {
      setRole(initialData.role);
      setCompany(initialData.company);
      setLocation(initialData.location ?? "");
      setEmploymentType(initialData.employment_type);
      setWorkModel(initialData.work_model);
      setPriority(initialData.priority);
      setSource(initialData.source);
      setMethod(initialData.method);
      setStatus(initialData.status);
      setAppliedDate(initialData.applied_date);
      setNextStep(initialData.next_step ?? "");
      setJobUrl(initialData.job_url ?? "");
      setNotes(initialData.notes ?? "");
    } else {
      setRole("");
      setCompany("");
      setLocation("");
      setEmploymentType("Full-time");
      setWorkModel("Not Specified");
      setPriority("Medium");
      setSource("LinkedIn");
      setMethod("Company Website");
      setStatus("Applied");
      setAppliedDate(getTodayDate());
      setNextStep("");
      setJobUrl("");
      setNotes("");
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!role.trim()) {
      setError("Position / role title is required.");
      return;
    }
    if (!company.trim()) {
      setError("Company name is required.");
      return;
    }
    if (!appliedDate) {
      setError("Applied date is required.");
      return;
    }
    const trimmedUrl = jobUrl.trim();
    if (trimmedUrl && !isValidHttpUrl(trimmedUrl)) {
      setError("Job URL must start with http:// or https://.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          role: role.trim(),
          company: company.trim(),
          location: location.trim() || null,
          employment_type: employmentType,
          work_model: workModel,
          priority,
          source,
          method,
          status,
          applied_date: appliedDate,
          next_step: nextStep.trim() || null,
          job_url: trimmedUrl || null,
          notes: notes.trim() || null,
        },
        initialData ? [] : selectedDocumentIds
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save application."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal backdrop"
        onClick={onClose}
        disabled={isSubmitting}
        className="fixed inset-0 bg-cat-text/35 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-form-title"
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2
              id="application-form-title"
              className="font-display text-xl font-extrabold text-cat-text"
            >
              {isEditing
                ? `Edit Application #${initialData.id}`
                : "Add New Application"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isEditing
                ? "Update role details or status."
                : "Application ID will be assigned automatically."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3 text-xs font-medium text-cat-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="app-role" className={labelClass}>
                Position / Role *
              </label>
              <input
                id="app-role"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Frontend Engineer"
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-company" className={labelClass}>
                Company *
              </label>
              <input
                id="app-company"
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. KopiCloud Labs"
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-location" className={labelClass}>
                Location
              </label>
              <input
                id="app-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Jakarta, ID or Remote"
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-date" className={labelClass}>
                Applied Date *
              </label>
              <input
                id="app-date"
                type="date"
                required
                value={appliedDate}
                onChange={(e) => setAppliedDate(e.target.value)}
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-status" className={labelClass}>
                Status
              </label>
              <select
                id="app-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                disabled={isSubmitting}
                className={inputClass}
              >
                {APPLICATION_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="app-employment" className={labelClass}>
                Employment Type
              </label>
              <select
                id="app-employment"
                value={employmentType}
                onChange={(e) =>
                  setEmploymentType(e.target.value as EmploymentType)
                }
                disabled={isSubmitting}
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
              <label htmlFor="app-work-model" className={labelClass}>
                Work Model
              </label>
              <select
                id="app-work-model"
                value={workModel}
                onChange={(e) => setWorkModel(e.target.value as WorkModel)}
                disabled={isSubmitting}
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
              <label htmlFor="app-priority" className={labelClass}>
                Priority
              </label>
              <select
                id="app-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                disabled={isSubmitting}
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
              <label htmlFor="app-source" className={labelClass}>
                Job Source
              </label>
              <select
                id="app-source"
                value={source}
                onChange={(e) => setSource(e.target.value as JobSource)}
                disabled={isSubmitting}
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
              <label htmlFor="app-method" className={labelClass}>
                Application Method
              </label>
              <select
                id="app-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as ApplicationMethod)}
                disabled={isSubmitting}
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
              <label htmlFor="app-next-step" className={labelClass}>
                Next Step
              </label>
              <input
                id="app-next-step"
                type="text"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                placeholder="e.g. Follow up on Jan 8"
                disabled={isSubmitting}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="app-url" className={labelClass}>
              Job Posting URL
            </label>
            <input
              id="app-url"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://..."
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="app-notes" className={labelClass}>
              Notes
            </label>
            <textarea
              id="app-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key requirements, recruiter contact, or interview notes..."
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>

          <ApplicationDocumentsSection
            userId={userId}
            applicationId={initialData ? initialData.id : null}
            selectedDocumentIds={selectedDocumentIds}
            onSelectedDocumentIdsChange={setSelectedDocumentIds}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-cat-text hover:bg-muted disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Add Application"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
