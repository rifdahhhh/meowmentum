import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
  type EmploymentType,
  type Priority,
  type WorkModel,
} from "@/types/application";
import type { DbApplication } from "@/types/database";

export interface KanbanFilters {
  searchQuery: string;
  statusFilter: ApplicationStatus | "All";
  priorityFilter: Priority | "All";
  employmentFilter: EmploymentType | "All";
  workModelFilter: WorkModel | "All";
}

export const EMPTY_KANBAN_FILTERS: KanbanFilters = {
  searchQuery: "",
  statusFilter: "All",
  priorityFilter: "All",
  employmentFilter: "All",
  workModelFilter: "All",
};

export function hasActiveKanbanFilters(filters: KanbanFilters): boolean {
  return (
    filters.searchQuery.trim() !== "" ||
    filters.statusFilter !== "All" ||
    filters.priorityFilter !== "All" ||
    filters.employmentFilter !== "All" ||
    filters.workModelFilter !== "All"
  );
}

export function filterKanbanApplications(
  applications: DbApplication[],
  filters: KanbanFilters
): DbApplication[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return applications.filter((app) => {
    if (query) {
      const haystack = [
        app.role,
        app.company,
        app.location ?? "",
        app.next_step ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (
      filters.statusFilter !== "All" &&
      app.status !== filters.statusFilter
    ) {
      return false;
    }
    if (
      filters.priorityFilter !== "All" &&
      app.priority !== filters.priorityFilter
    ) {
      return false;
    }
    if (
      filters.employmentFilter !== "All" &&
      app.employment_type !== filters.employmentFilter
    ) {
      return false;
    }
    if (
      filters.workModelFilter !== "All" &&
      app.work_model !== filters.workModelFilter
    ) {
      return false;
    }
    return true;
  });
}

export function groupKanbanApplications(
  applications: DbApplication[]
): Record<ApplicationStatus, DbApplication[]> {
  const groups = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, [] as DbApplication[]])
  ) as Record<ApplicationStatus, DbApplication[]>;

  for (const app of applications) {
    if (groups[app.status]) {
      groups[app.status].push(app);
    } else {
      groups.Applied.push(app);
    }
  }

  return groups;
}
