"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  LogIn,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import { DocumentFormModal } from "@/components/documents/document-form-modal";
import { DocumentPreviewModal } from "@/components/documents/document-preview-modal";
import {
  createDocumentSignedUrl,
  deleteDocument,
  listDocumentsWithUsage,
  setDefaultCv,
  type DocumentWithUsage,
} from "@/lib/documents-service";
import {
  formatFileSize,
  getDocumentDownloadName,
  getDocumentFileExtension,
  triggerFileDownload,
} from "@/lib/documents";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
} from "@/types/document";
import type { DbDocument } from "@/types/database";

export function DocumentsManager() {
  const { user, isLoading: authLoading, isConfigured } = useAuth();

  const [items, setItems] = useState<DocumentWithUsage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    DocumentCategory | "All"
  >("All");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<DbDocument | null>(
    null
  );
  const [previewDocument, setPreviewDocument] = useState<DbDocument | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [defaultingId, setDefaultingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!user || !isConfigured) return;
    const supabase = createClient();
    if (!supabase) return;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const rows = await listDocumentsWithUsage(supabase, user.id);
      setItems(rows);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to load documents."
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
        if (!cancelled) setItems([]);
      });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) void fetchDocuments();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, fetchDocuments]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter(({ document }) => {
      if (categoryFilter !== "All" && document.document_type !== categoryFilter) {
        return false;
      }
      if (!query) return true;
      return [
        document.title,
        document.description ?? "",
        document.file_name ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [items, searchQuery, categoryFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" || categoryFilter !== "All";

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("All");
  };

  const handleOpenUpload = () => {
    setEditingDocument(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (document: DbDocument) => {
    setEditingDocument(document);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const handleSaved = async (saved: DbDocument) => {
    const wasEditing = editingDocument !== null;
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingDocument(null);
    setIsFormOpen(false);
    await fetchDocuments();
    setSuccessMessage(
      wasEditing
        ? `Updated "${saved.title}".`
        : `Uploaded "${saved.title}" to My Documents.`
    );
  };

  const handleDelete = async (document: DbDocument) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) {
      setErrorMessage("Supabase is not configured.");
      return;
    }

    setDeletingId(document.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmDeleteId(null);
    try {
      const { cleanupError } = await deleteDocument(
        supabase,
        user.id,
        document.id
      );
      if (previewDocument?.id === document.id) setPreviewDocument(null);
      await fetchDocuments();
      if (cleanupError) {
        setErrorMessage(
          `Document deleted, but storage cleanup had a problem: ${cleanupError}`
        );
      } else {
        setSuccessMessage(`Deleted "${document.title}".`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete document."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleDefaultCv = async (document: DbDocument, nextDefault: boolean) => {
    if (!user) return;
    const supabase = createClient();
    if (!supabase) {
      setErrorMessage("Supabase is not configured.");
      return;
    }

    setDefaultingId(document.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await setDefaultCv(supabase, user.id, document.id, nextDefault);
      await fetchDocuments();
      setSuccessMessage(
        nextDefault
          ? `"${document.title}" is now your default CV.`
          : `"${document.title}" is no longer marked as default CV.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update default CV."
      );
    } finally {
      setDefaultingId(null);
    }
  };

  const handleDownload = async (document: DbDocument) => {
    const supabase = createClient();
    if (!supabase) {
      setErrorMessage("Supabase is not configured.");
      return;
    }

    setDownloadingId(document.id);
    setErrorMessage(null);
    try {
      const fileName = getDocumentDownloadName(document);
      const url = await createDocumentSignedUrl(supabase, document, {
        expiresIn: 60,
        downloadFileName: fileName,
      });
      triggerFileDownload(url, fileName);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to download document."
      );
    } finally {
      setDownloadingId(null);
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
          with your Supabase project URL and anon key to manage live documents.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <FileText className="mx-auto h-10 w-10 text-cat-orange" />
        <h2 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to view your documents
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Your CVs, cover letters, and supporting files are private and
          protected by Row Level Security.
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep your CV versions, cover letters, and supporting documents
            organized and ready to attach ({items.length} total).
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenUpload}
          className="inline-flex w-fit items-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90"
        >
          <Upload className="h-4 w-4" />
          Upload Document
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
        aria-label="Search and filter documents"
        className="rounded-2xl border border-border bg-card p-4 shadow-xs"
      >
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search document name, file, or description..."
              aria-label="Search documents"
              className="w-full rounded-xl border border-input bg-cat-cream/60 py-2 pl-9 pr-3 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as DocumentCategory | "All")
            }
            className={selectClass}
          >
            <option value="All">All Categories</option>
            {DOCUMENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-end">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-cat-cream px-3 py-2 text-xs font-semibold text-cat-text hover:bg-cat-peach/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filters
              </button>
            ) : (
              <span className="text-xs text-muted-foreground">
                {filteredItems.length} document
                {filteredItems.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </div>

        {hasActiveFilters && (
          <p className="mt-3 text-xs text-muted-foreground">
            Showing {filteredItems.length} of {items.length} documents
          </p>
        )}
      </section>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
          Gathering your documents...
        </div>
      ) : items.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-10 text-center shadow-xs">
          <CatMascotLogo className="mx-auto h-12 w-12" />
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            Nothing here yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Every great journey starts somewhere! Upload your CV, cover letter,
            portfolio, or certificates to reuse them across applications.
          </p>
          <button
            type="button"
            onClick={handleOpenUpload}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90"
          >
            <Plus className="h-4 w-4" />
            Upload First Document
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-xs">
          <FileText className="mx-auto h-9 w-9 text-cat-orange" />
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            No documents match your filters
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Try a different search term or clear the active filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2 text-sm font-semibold text-cat-text hover:bg-cat-peach/50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map(({ document, applications }) => {
            const extension = getDocumentFileExtension(document);
            const isDeleting = deletingId === document.id;
            const isDownloading = downloadingId === document.id;
            const isDefaulting = defaultingId === document.id;

            return (
              <article
                key={document.id}
                className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cat-peach/60 text-cat-brown">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-bold text-cat-text">
                        {document.title}
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {document.file_name ?? "Uploaded document"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="inline-block rounded-full bg-cat-sage/65 px-2.5 py-0.5 text-[11px] font-semibold text-cat-text">
                      {document.document_type}
                    </span>
                    {document.is_default_cv && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-cat-yellow/70 px-2.5 py-0.5 text-[11px] font-bold text-cat-text">
                        <Star className="h-3 w-3 fill-current" />
                        Default CV
                      </span>
                    )}
                  </div>
                </div>

                {document.description && (
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    {document.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="rounded-full bg-cat-cream px-2 py-0.5 font-semibold text-cat-text">
                    {(extension || "FILE").toUpperCase()}
                  </span>
                  <span className="rounded-full bg-cat-cream px-2 py-0.5">
                    {formatFileSize(document.file_size_bytes)}
                  </span>
                  <span className="rounded-full bg-cat-cream px-2 py-0.5">
                    Uploaded{" "}
                    {new Date(document.created_at).toLocaleDateString()}
                  </span>
                </div>

                <div className="mt-4 rounded-xl border border-border/80 bg-cat-cream/55 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-cat-brown">
                    Used in Applications
                  </p>
                  {applications.length === 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Not attached to any application yet.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 text-xs text-cat-text">
                      {applications.map((application) => (
                        <li key={application.id}>
                          {application.role} at {application.company}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/80 pt-3">
                  <button
                    type="button"
                    onClick={() => setPreviewDocument(document)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-peach/40"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownload(document)}
                    disabled={isDownloading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-peach/40 disabled:opacity-60"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(document)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-peach/40"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  {document.document_type === "CV/Resume" && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleDefaultCv(document, !document.is_default_cv)
                      }
                      disabled={isDefaulting}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60",
                        document.is_default_cv
                          ? "border-cat-sage bg-cat-sage/40 text-cat-text hover:bg-cat-sage/60"
                          : "border-border bg-card text-cat-text hover:bg-cat-peach/40"
                      )}
                    >
                      {isDefaulting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Star
                          className={cn(
                            "h-3.5 w-3.5",
                            document.is_default_cv && "fill-current"
                          )}
                        />
                      )}
                      {document.is_default_cv ? "Unset Default" : "Set Default CV"}
                    </button>
                  )}

                  <div className="ml-auto">
                    {confirmDeleteId === document.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDelete(document)}
                          disabled={isDeleting}
                          className="inline-flex items-center gap-1 rounded-lg bg-destructive px-2.5 py-1.5 text-xs font-bold text-destructive-foreground disabled:opacity-60"
                        >
                          {isDeleting && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-cat-text"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(document.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-cat-pink/40 px-2.5 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-pink/70"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isFormOpen && (
        <DocumentFormModal
          userId={user.id}
          initialDocument={editingDocument}
          onClose={() => {
            setIsFormOpen(false);
            setEditingDocument(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {previewDocument && (
        <DocumentPreviewModal
          document={previewDocument}
          onClose={() => setPreviewDocument(null)}
        />
      )}
    </div>
  );
}
