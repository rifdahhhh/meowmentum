"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  Loader2,
  LogIn,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { ApplicationDetailModal } from "@/components/applications/application-detail-modal";
import { ApplicationFormModal } from "@/components/applications/application-form-modal";
import { useAuth } from "@/components/auth-provider";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import {
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
  updateApplicationStatus,
  type ApplicationInput,
} from "@/lib/applications-service";
import { attachDocumentsToApplication } from "@/lib/documents-service";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  PRIORITIES,
  type ApplicationStatus,
  type EmploymentType,
  type Priority,
} from "@/types/application";
import type { DbApplication } from "@/types/database";

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  Applied: "bg-muted text-cat-text",
  Screening: "bg-cat-yellow/70 text-cat-text",
  Assessment: "bg-cat-peach text-cat-text",
  Interview: "bg-cat-orange/25 text-cat-text",
  Offering: "bg-cat-sage/75 text-cat-text",
  Accepted: "bg-cat-brown/20 text-cat-text",
  Rejected: "bg-cat-pink/70 text-cat-text",
  Withdrawn: "bg-muted text-muted-foreground",
};

const PRIORITY_STYLES: Record<Priority, string> = {
  High: "bg-cat-pink/80 text-cat-text",
  Medium: "bg-cat-yellow/70 text-cat-text",
  Low: "bg-muted text-muted-foreground",
};

export function ApplicationsManager() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();

  const [applications, setApplications] = useState<DbApplication[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "All">(
    "All"
  );
  const [employmentFilter, setEmploymentFilter] = useState<
    EmploymentType | "All"
  >("All");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "All">("All");

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<DbApplication | null>(null);
  const [viewingApp, setViewingApp] = useState<DbApplication | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchApplications = useCallback(async () => {
    if (!user || !isConfigured) return;
    const supabase = createClient();
    if (!supabase) return;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const rows = await listApplications(supabase);
      setApplications(rows);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load applications."
      );
    } finally {
      setIsLoading(false);
    }
  }, [user, isConfigured]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    if (!user || !isConfigured) {
      Promise.resolve().then(() => {
        if (!cancelled) setApplications([]);
      });
      return () => {
        cancelled = true;
      };
    }
    Promise.resolve().then(() => {
      if (!cancelled) void fetchApplications();
    });
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, fetchApplications]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (
        q &&
        !app.company.toLowerCase().includes(q) &&
        !app.role.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== "All" && app.status !== statusFilter) return false;
      if (
        employmentFilter !== "All" &&
        app.employment_type !== employmentFilter
      ) {
        return false;
      }
      if (priorityFilter !== "All" && app.priority !== priorityFilter) {
        return false;
      }
      return true;
    });
  }, [
    applications,
    searchQuery,
    statusFilter,
    employmentFilter,
    priorityFilter,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "All" ||
    employmentFilter !== "All" ||
    priorityFilter !== "All";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setEmploymentFilter("All");
    setPriorityFilter("All");
  };

  const handleOpenAdd = () => {
    setEditingApp(null);
    setSuccessMessage(null);
    setErrorMessage(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (app: DbApplication) => {
    setEditingApp(app);
    setSuccessMessage(null);
    setErrorMessage(null);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (
    input: ApplicationInput,
    documentIds: string[] = []
  ) => {
    if (!user) throw new Error("You must be signed in.");
    const supabase = createClient();
    if (!supabase) throw new Error("Supabase is not configured.");

    if (editingApp) {
      const updated = await updateApplication(
        supabase,
        user.id,
        editingApp.id,
        input,
        editingApp
      );
      setApplications((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSuccessMessage(
        `Updated Application #${updated.id} (${updated.role} at ${updated.company}).`
      );
    } else {
      const created = await createApplication(supabase, user.id, input);
      if (documentIds.length > 0) {
        try {
          await attachDocumentsToApplication(
            supabase,
            user.id,
            created.id,
            documentIds
          );
        } catch (err) {
          setErrorMessage(
            `Application created, but some documents could not be attached: ${
              err instanceof Error ? err.message : "Unknown error"
            }`
          );
        }
      }
      setApplications((prev) => [created, ...prev]);
      setSuccessMessage(
        `Added Application #${created.id} (${created.role} at ${created.company}).`
      );
    }
  };

  const handleStatusChange = async (
    app: DbApplication,
    targetStatus: ApplicationStatus
  ) => {
    if (!user) throw new Error("You must be signed in.");
    if (app.status === targetStatus) return;
    const supabase = createClient();
    if (!supabase) throw new Error("Supabase is not configured.");

    const previous = app;
    setErrorMessage(null);
    setSuccessMessage(null);

    setApplications((prev) =>
      prev.map((item) =>
        item.id === app.id ? { ...item, status: targetStatus } : item
      )
    );
    setViewingApp((prev) =>
      prev && prev.id === app.id ? { ...prev, status: targetStatus } : prev
    );

    try {
      const updated = await updateApplicationStatus(
        supabase,
        user.id,
        app.id,
        targetStatus,
        previous.status
      );
      setApplications((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setViewingApp((prev) =>
        prev && prev.id === updated.id ? updated : prev
      );
      setSuccessMessage(
        `Moved ${updated.role} at ${updated.company} to ${updated.status}.`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to update application status.";
      setApplications((prev) =>
        prev.map((item) => (item.id === app.id ? previous : item))
      );
      setViewingApp((prev) =>
        prev && prev.id === app.id ? previous : prev
      );
      setErrorMessage(message);
      throw err instanceof Error ? err : new Error(message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) return;

    setDeletingId(id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteApplication(supabase, user.id, id);
      setApplications((prev) => prev.filter((item) => item.id !== id));
      if (viewingApp?.id === id) setViewingApp(null);
      setSuccessMessage(`Deleted Application #${id}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete application."
      );
    } finally {
      setDeletingId(null);
    }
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
          Update <code className="rounded bg-muted px-1 py-0.5">.env.local</code>{" "}
          with your Supabase project URL and anon key to manage live
          applications.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <BriefcaseBusiness className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to manage your applications
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Your applications are private and protected by Row Level Security.
          Sign in or create an account to add, edit, and track your roles.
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

  const selectClass =
    "rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-xs font-medium text-cat-text focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 sm:text-sm";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            Applications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track and manage your submitted job applications ({applications.length}{" "}
            total).
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90"
        >
          <Plus className="h-4 w-4" />
          Add Application
        </button>
      </div>

      {/* Feedback Alerts */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-destructive/30 bg-cat-pink/50 px-4 py-3 text-xs font-medium text-cat-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-cat-sage bg-cat-sage/45 px-4 py-3 text-xs font-medium text-cat-text"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-cat-brown" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Search & Filters */}
      <section
        aria-label="Search and filter applications"
        className="rounded-2xl border border-border bg-card p-4 shadow-xs"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company or position..."
              aria-label="Search by company or position"
              className="w-full rounded-xl border border-input bg-cat-cream/60 py-2 pl-9 pr-3 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as ApplicationStatus | "All")
            }
            className={selectClass}
          >
            <option value="All">All Statuses</option>
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by employment type"
            value={employmentFilter}
            onChange={(e) =>
              setEmploymentFilter(e.target.value as EmploymentType | "All")
            }
            className={selectClass}
          >
            <option value="All">All Types</option>
            {EMPLOYMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as Priority | "All")
            }
            className={selectClass}
          >
            <option value="All">All Priorities</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Showing {filteredApplications.length} of {applications.length}{" "}
              applications
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-semibold text-cat-brown hover:text-cat-text"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          </div>
        )}
      </section>

      {/* Applications List / Table */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
          Gathering your applications...
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-10 text-center shadow-xs">
          {applications.length === 0 ? (
            <CatMascotLogo className="mx-auto h-12 w-12" />
          ) : (
            <PawPrintIcon className="pointer-events-none mx-auto h-12 w-12 text-cat-peach" />
          )}
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            {applications.length === 0
              ? "Nothing here yet"
              : "No applications match your filters"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {applications.length === 0
              ? "Every great journey starts somewhere! Add your first job application to start tracking stages, interviews, and notes."
              : "Try adjusting your search query or resetting the active filters."}
          </p>
          <div className="mt-4">
            {applications.length === 0 ? (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
              >
                <Plus className="h-4 w-4" />
                Add First Application
              </button>
            ) : (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2 text-sm font-semibold text-cat-text hover:bg-cat-peach/50"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-cat-cream/80 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-3 pl-5 pr-4">Position &amp; Company</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Applied</th>
                    <th className="py-3 pl-4 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {filteredApplications.map((app) => (
                    <tr
                      key={app.id}
                      className="transition-colors hover:bg-cat-cream/40"
                    >
                      <td className="min-w-[220px] py-3.5 pl-5 pr-4">
                        <p className="font-display font-bold text-cat-text">
                          {app.role}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {app.company} · {app.location ?? "Remote"} (
                          {app.work_model})
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            STATUS_STYLES[app.status]
                          )}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            PRIORITY_STYLES[app.priority]
                          )}
                        >
                          {app.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {app.employment_type}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {app.applied_date}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingApp(app)}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-cat-peach/50 hover:text-cat-text"
                            aria-label={`View application #${app.id}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(app)}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-cat-yellow/60 hover:text-cat-text"
                            aria-label={`Edit application #${app.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(app.id)}
                            disabled={deletingId === app.id}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-cat-pink/70 hover:text-destructive disabled:opacity-50"
                            aria-label={`Delete application #${app.id}`}
                          >
                            {deletingId === app.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredApplications.map((app) => (
              <div
                key={app.id}
                className="rounded-2xl border border-border bg-card p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-cat-text">
                      {app.role}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {app.company} · {app.applied_date}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      STATUS_STYLES[app.status]
                    )}
                  >
                    {app.status}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      PRIORITY_STYLES[app.priority]
                    )}
                  >
                    {app.priority}
                  </span>
                  <span className="rounded-full bg-cat-cream px-2.5 py-0.5 text-[11px] text-muted-foreground">
                    {app.employment_type}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-border/80 pt-3">
                  <button
                    type="button"
                    onClick={() => setViewingApp(app)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-cat-text"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(app)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-cat-text"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(app.id)}
                    disabled={deletingId === app.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 bg-cat-pink/40 px-2.5 py-1.5 text-xs font-semibold text-cat-text disabled:opacity-50"
                  >
                    {deletingId === app.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    )}
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Modal */}
      <ApplicationFormModal
        isOpen={isFormOpen}
        userId={user.id}
        initialData={editingApp}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleFormSubmit}
      />

      {/* Detail Modal */}
      <ApplicationDetailModal
        application={viewingApp}
        userId={user.id}
        onClose={() => setViewingApp(null)}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}
