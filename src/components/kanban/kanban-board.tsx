"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  GripVertical,
  Kanban,
  Loader2,
  LogIn,
  Plus,
  RotateCcw,
  Search,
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
import {
  EMPTY_KANBAN_FILTERS,
  filterKanbanApplications,
  groupKanbanApplications,
  hasActiveKanbanFilters,
  type KanbanFilters,
} from "@/lib/kanban";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  PRIORITIES,
  WORK_MODELS,
  type ApplicationStatus,
  type EmploymentType,
  type Priority,
  type WorkModel,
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

const STATUS_HEADERS: Record<ApplicationStatus, string> = {
  Applied: "bg-muted/80",
  Screening: "bg-cat-yellow/45",
  Assessment: "bg-cat-peach/65",
  Interview: "bg-cat-orange/20",
  Offering: "bg-cat-sage/50",
  Accepted: "bg-cat-brown/15",
  Rejected: "bg-cat-pink/50",
  Withdrawn: "bg-muted/60",
};

const PRIORITY_STYLES: Record<Priority, string> = {
  High: "bg-cat-pink/80 text-cat-text",
  Medium: "bg-cat-yellow/70 text-cat-text",
  Low: "bg-muted text-muted-foreground",
};

const DRAG_MIME = "application/x-application-id";

export function KanbanBoard() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();

  const [applications, setApplications] = useState<DbApplication[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [filters, setFilters] = useState<KanbanFilters>(EMPTY_KANBAN_FILTERS);

  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverStatus, setDragOverStatus] =
    useState<ApplicationStatus | null>(null);
  const [movingIds, setMovingIds] = useState<Set<number>>(new Set());
  const movingRef = useRef<Set<number>>(new Set());

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAppId, setEditingAppId] = useState<number | null>(null);
  const [viewingAppId, setViewingAppId] = useState<number | null>(null);

  const editingApp =
    applications.find((item) => item.id === editingAppId) ?? null;
  const viewingApp =
    applications.find((item) => item.id === viewingAppId) ?? null;

  const fetchApplications = useCallback(
    async (showLoading = true) => {
      if (!user || !isConfigured) return;
      const supabase = createClient();
      if (!supabase) return;

      if (showLoading) {
        setIsLoading(true);
        setErrorMessage(null);
      }
      try {
        const rows = await listApplications(supabase);
        setApplications(rows);
        if (showLoading) setErrorMessage(null);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load applications."
        );
      } finally {
        if (showLoading) setIsLoading(false);
      }
    },
    [user, isConfigured]
  );

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (!user || !isConfigured) {
      Promise.resolve().then(() => {
        if (!cancelled) setApplications([]);
      });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) fetchApplications();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, fetchApplications]);

  const filteredApplications = useMemo(
    () => filterKanbanApplications(applications, filters),
    [applications, filters]
  );

  const groupedApplications = useMemo(
    () => groupKanbanApplications(filteredApplications),
    [filteredApplications]
  );

  const updateFilter = <K extends keyof KanbanFilters>(
    key: K,
    value: KanbanFilters[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => setFilters(EMPTY_KANBAN_FILTERS);

  const handleMoveStatus = useCallback(
    async (applicationId: number, targetStatus: ApplicationStatus) => {
      if (!user) return;
      const supabase = createClient();
      if (!supabase) {
        setErrorMessage("Supabase is not configured.");
        return;
      }

      const current = applications.find((item) => item.id === applicationId);
      if (!current || current.status === targetStatus) return;
      if (movingRef.current.has(applicationId)) return;

      const previousStatus = current.status;
      movingRef.current.add(applicationId);
      setMovingIds(new Set(movingRef.current));
      setErrorMessage(null);
      setSuccessMessage(null);

      // Optimistic move; reconciled with the persisted row below.
      setApplications((prev) =>
        prev.map((item) =>
          item.id === applicationId
            ? { ...item, status: targetStatus }
            : item
        )
      );

      try {
        const updated = await updateApplicationStatus(
          supabase,
          user.id,
          applicationId,
          targetStatus,
          previousStatus
        );
        setApplications((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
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
          prev.map((item) => (item.id === applicationId ? current : item))
        );
        setErrorMessage(message);
        throw err instanceof Error ? err : new Error(message);
      } finally {
        movingRef.current.delete(applicationId);
        setMovingIds(new Set(movingRef.current));
      }
    },
    [applications, user]
  );

  const handleDragStart = (
    event: DragEvent<HTMLElement>,
    app: DbApplication
  ) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(DRAG_MIME, String(app.id));
    event.dataTransfer.setData("text/plain", String(app.id));
    setDraggingId(app.id);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverStatus(null);
  };

  const handleDragOver = (
    event: DragEvent<HTMLElement>,
    status: ApplicationStatus
  ) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== status) setDragOverStatus(status);
  };

  const handleDragLeave = (
    event: DragEvent<HTMLElement>,
    status: ApplicationStatus
  ) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setDragOverStatus((current) => (current === status ? null : current));
  };

  const handleDrop = (
    event: DragEvent<HTMLElement>,
    status: ApplicationStatus
  ) => {
    event.preventDefault();
    const rawId =
      event.dataTransfer.getData(DRAG_MIME) ||
      event.dataTransfer.getData("text/plain") ||
      (draggingId !== null ? String(draggingId) : "");
    setDraggingId(null);
    setDragOverStatus(null);

    const id = Number(rawId);
    if (!Number.isInteger(id)) return;
    void handleMoveStatus(id, status).catch(() => {});
  };

  const handleOpenAdd = () => {
    setEditingAppId(null);
    setSuccessMessage(null);
    setErrorMessage(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (app: DbApplication) => {
    setEditingAppId(app.id);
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

  const handleDelete = async (id: number) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteApplication(supabase, user.id, id);
      setApplications((prev) => prev.filter((item) => item.id !== id));
      if (viewingAppId === id) setViewingAppId(null);
      setSuccessMessage(`Deleted Application #${id}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete application."
      );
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
          with your Supabase project URL and anon key to use the live Kanban
          board.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <Kanban className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to view your Kanban board
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Your pipeline is private and protected by Row Level Security. Sign in
          or create an account to drag applications between statuses.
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
  const filtersActive = hasActiveKanbanFilters(filters);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            Kanban Board
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag applications between statuses to update your job pipeline (
            {applications.length} total).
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

      <section
        aria-label="Search and filter applications"
        className="rounded-2xl border border-border bg-card p-4 shadow-xs"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(e) => updateFilter("searchQuery", e.target.value)}
              placeholder="Search company, position, location..."
              aria-label="Search applications"
              className="w-full rounded-xl border border-input bg-cat-cream/60 py-2 pl-9 pr-3 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={filters.statusFilter}
            onChange={(e) =>
              updateFilter(
                "statusFilter",
                e.target.value as ApplicationStatus | "All"
              )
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
            aria-label="Filter by priority"
            value={filters.priorityFilter}
            onChange={(e) =>
              updateFilter("priorityFilter", e.target.value as Priority | "All")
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

          <select
            aria-label="Filter by employment type"
            value={filters.employmentFilter}
            onChange={(e) =>
              updateFilter(
                "employmentFilter",
                e.target.value as EmploymentType | "All"
              )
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
            aria-label="Filter by work model"
            value={filters.workModelFilter}
            onChange={(e) =>
              updateFilter(
                "workModelFilter",
                e.target.value as WorkModel | "All"
              )
            }
            className={selectClass}
          >
            <option value="All">All Work Models</option>
            {WORK_MODELS.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </div>

        {filtersActive && (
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

      {!isLoading && applications.length === 0 && (
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
          <CatMascotLogo className="mx-auto h-12 w-12" />
          <h2 className="mt-2 font-display text-lg font-bold text-cat-text">
            Nothing here yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Every great journey starts somewhere! Add your first application to
            see it appear in the Applied column.
          </p>
          <Link
            href="/applications"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
          >
            <Plus className="h-4 w-4" />
            Go to Applications
          </Link>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
          Gathering your applications...
        </div>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          <div className="flex min-h-[420px] snap-x gap-4">
            {APPLICATION_STATUSES.map((status) => {
              const statusApps = groupedApplications[status];
              const isDropTarget = dragOverStatus === status;

              return (
                <section
                  key={status}
                  data-status={status}
                  aria-label={`${status} column`}
                  onDragOver={(e) => handleDragOver(e, status)}
                  onDragLeave={(e) => handleDragLeave(e, status)}
                  onDrop={(e) => handleDrop(e, status)}
                  className={cn(
                    "flex w-[280px] shrink-0 snap-start flex-col rounded-2xl border bg-card/70 p-3 shadow-xs transition-colors sm:w-[300px]",
                    isDropTarget
                      ? "border-cat-orange bg-cat-peach/25 ring-2 ring-cat-orange/40"
                      : "border-border"
                  )}
                >
                  <header
                    className={cn(
                      "mb-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2",
                      STATUS_HEADERS[status]
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold",
                        STATUS_STYLES[status]
                      )}
                    >
                      {status}
                    </span>
                    <span
                      className="rounded-full bg-card/80 px-2 py-0.5 text-xs font-semibold text-muted-foreground"
                      aria-label={`${statusApps.length} applications`}
                    >
                      {statusApps.length}
                    </span>
                  </header>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {statusApps.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/90 bg-cat-cream/40 px-3 py-6 text-center text-xs text-muted-foreground">
                        {isDropTarget
                          ? `Drop here to move to ${status}`
                          : "No applications in this status"}
                      </div>
                    ) : (
                      statusApps.map((app) => {
                        const isMoving = movingIds.has(app.id);
                        const isDragging = draggingId === app.id;

                        return (
                          <article
                            key={app.id}
                            draggable={!isMoving}
                            data-application-id={app.id}
                            onDragStart={(e) => handleDragStart(e, app)}
                            onDragEnd={handleDragEnd}
                            className={cn(
                              "group cursor-grab rounded-xl border border-border bg-card p-3.5 shadow-xs transition-all active:cursor-grabbing",
                              isDragging && "opacity-45",
                              isMoving && "animate-pulse"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="font-display text-sm font-bold leading-snug text-cat-text">
                                  {app.role}
                                </h3>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {app.company}
                                  {app.location ? ` · ${app.location}` : ""}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                                  PRIORITY_STYLES[app.priority]
                                )}
                              >
                                {app.priority}
                              </span>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-cat-cream px-2 py-0.5 text-[11px] text-muted-foreground">
                                {app.employment_type}
                              </span>
                              <span className="rounded-full bg-cat-cream px-2 py-0.5 text-[11px] text-muted-foreground">
                                {app.work_model}
                              </span>
                            </div>

                            {app.next_step && (
                              <p className="mt-2 rounded-lg bg-cat-yellow/30 px-2 py-1.5 text-[11px] text-cat-text">
                                <span className="font-semibold">Next:</span>{" "}
                                {app.next_step}
                              </p>
                            )}

                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/80 pt-2.5">
                              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                {isMoving ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cat-orange" />
                                ) : (
                                  <GripVertical className="h-3.5 w-3.5" />
                                )}
                                <span>{app.applied_date}</span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label={`Change status for ${app.role} at ${app.company}`}
                                  value={app.status}
                                  disabled={isMoving}
                                  onChange={(e) => {
                                    void handleMoveStatus(
                                      app.id,
                                      e.target.value as ApplicationStatus
                                    ).catch(() => {});
                                  }}
                                  className="max-w-[112px] rounded-lg border border-input bg-cat-cream/60 px-1.5 py-1 text-[11px] font-medium text-cat-text focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
                                >
                                  {APPLICATION_STATUSES.map((item) => (
                                    <option key={item} value={item}>
                                      {item}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setViewingAppId(app.id)}
                                  className="rounded-lg p-1 text-muted-foreground hover:bg-cat-peach/50 hover:text-cat-text"
                                  aria-label={`View application #${app.id}`}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      <ApplicationFormModal
        isOpen={isFormOpen}
        userId={user.id}
        initialData={editingApp}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleFormSubmit}
      />

      <ApplicationDetailModal
        application={viewingApp}
        userId={user.id}
        onClose={() => setViewingAppId(null)}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
        onStatusChange={(app, status) => handleMoveStatus(app.id, status)}
      />
    </div>
  );
}
