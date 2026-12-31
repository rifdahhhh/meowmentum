"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { ApplicationDocumentsSection } from "@/components/documents/application-documents-section";
import { listApplicationEvents } from "@/lib/applications-service";
import { createClient } from "@/lib/supabase/client";
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from "@/types/application";
import type { DbApplication, DbApplicationEvent } from "@/types/database";

interface ApplicationDetailModalProps {
  application: DbApplication | null;
  userId: string;
  onClose: () => void;
  onEdit: (app: DbApplication) => void;
  onDelete: (id: number) => Promise<void>;
  onStatusChange?: (
    app: DbApplication,
    status: ApplicationStatus
  ) => Promise<void>;
}

export function ApplicationDetailModal({
  application,
  userId,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: ApplicationDetailModalProps) {
  const [events, setEvents] = useState<DbApplicationEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    if (!application) {
      setStatusError(null);
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    let active = true;
    setIsLoadingEvents(true);
    listApplicationEvents(supabase, application.id)
      .then((rows) => {
        if (active) setEvents(rows);
      })
      .catch(() => {
        if (active) setEvents([]);
      })
      .finally(() => {
        if (active) setIsLoadingEvents(false);
      });

    return () => {
      active = false;
    };
  }, [application]);

  if (!application) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(application.id);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  const handleStatusChange = async (nextStatus: ApplicationStatus) => {
    if (
      !onStatusChange ||
      isUpdatingStatus ||
      nextStatus === application.status
    ) {
      return;
    }
    setStatusError(null);
    setIsUpdatingStatus(true);
    try {
      await onStatusChange(application, nextStatus);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Failed to update application status."
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close detail modal backdrop"
        onClick={onClose}
        disabled={isDeleting}
        className="fixed inset-0 bg-cat-text/35 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-detail-title"
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <span className="inline-block rounded-full bg-cat-peach/80 px-2.5 py-0.5 text-xs font-bold text-cat-text">
              Application #{application.id}
            </span>
            <h2
              id="application-detail-title"
              className="mt-2 font-display text-2xl font-extrabold text-cat-text"
            >
              {application.role}
            </h2>
            <p className="text-sm font-semibold text-cat-brown">
              {application.company}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close detail modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Metadata Grid */}
          <div className="grid gap-3 rounded-xl border border-border bg-cat-cream/60 p-4 text-xs sm:grid-cols-2">
            <div className="flex items-center gap-2 text-cat-text">
              <MapPin className="h-4 w-4 text-cat-orange" />
              <span>
                <strong>Location:</strong> {application.location ?? "—"} (
                {application.work_model})
              </span>
            </div>
            <div className="flex items-center gap-2 text-cat-text">
              <Calendar className="h-4 w-4 text-cat-orange" />
              <span>
                <strong>Applied:</strong> {application.applied_date}
              </span>
            </div>
            {onStatusChange ? (
              <div className="space-y-1">
                <label
                  htmlFor="detail-status"
                  className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Status
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="detail-status"
                    value={application.status}
                    disabled={isUpdatingStatus}
                    onChange={(e) =>
                      handleStatusChange(e.target.value as ApplicationStatus)
                    }
                    className="w-full max-w-[180px] rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs font-medium text-cat-text focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
                  >
                    {APPLICATION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  {isUpdatingStatus && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Saving...
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <strong>Status:</strong> {application.status}
              </div>
            )}
            <div>
              <strong>Type:</strong> {application.employment_type}
            </div>
            <div>
              <strong>Priority:</strong> {application.priority}
            </div>
            <div>
              <strong>Source:</strong> {application.source}
            </div>
            <div>
              <strong>Method:</strong> {application.method}
            </div>
          </div>

          {statusError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3 text-xs font-medium text-cat-text"
            >
              <span>{statusError}</span>
            </div>
          )}

          {application.next_step && (
            <div className="rounded-xl border border-border bg-cat-yellow/35 p-3.5 text-sm text-cat-text">
              <strong className="text-xs uppercase tracking-wide text-cat-brown">
                Next Step:
              </strong>{" "}
              {application.next_step}
            </div>
          )}

          {application.job_url && (
            <div>
              <a
                href={application.job_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-cat-brown underline-offset-4 hover:underline"
              >
                Open Job Posting
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {application.notes && (
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Notes
              </h3>
              <p className="whitespace-pre-wrap rounded-xl border border-border bg-cat-cream/50 p-3.5 text-sm text-cat-text">
                {application.notes}
              </p>
            </div>
          )}

          <ApplicationDocumentsSection
            key={application.id}
            userId={userId}
            applicationId={application.id}
          />

          {/* Event Timeline */}
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-cat-orange" />
              Activity History
            </h3>
            {isLoadingEvents ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading events...
              </div>
            ) : events.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No recorded events yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {events.map((evt) => (
                  <li
                    key={evt.id}
                    className="rounded-xl border border-border/80 bg-cat-cream/50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-cat-text">
                        {evt.title}
                      </span>
                      <span className="text-muted-foreground">
                        {new Date(evt.occurred_at).toLocaleDateString()}
                      </span>
                    </div>
                    {evt.description && (
                      <p className="mt-0.5 text-muted-foreground">
                        {evt.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-destructive">
                  Delete Application #{application.id}?
                </span>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-destructive px-3 py-1.5 text-xs font-bold text-destructive-foreground disabled:opacity-60"
                >
                  {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-cat-text"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-cat-pink/40 px-3.5 py-2 text-xs font-semibold text-cat-text hover:bg-cat-pink/70"
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                Delete
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(application);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cat-orange px-4 py-2 text-xs font-bold text-cat-text shadow-xs hover:bg-cat-orange/90 sm:text-sm"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Application
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
