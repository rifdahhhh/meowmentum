"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Paperclip,
  Upload,
  X,
} from "lucide-react";
import { DocumentFormModal } from "@/components/documents/document-form-modal";
import { DocumentPreviewModal } from "@/components/documents/document-preview-modal";
import {
  attachDocumentToApplication,
  createDocumentSignedUrl,
  detachDocumentFromApplication,
  listApplicationDocuments,
  listDocuments,
} from "@/lib/documents-service";
import {
  formatFileSize,
  getDocumentDownloadName,
  getDocumentFileExtension,
  triggerFileDownload,
} from "@/lib/documents";
import { createClient } from "@/lib/supabase/client";
import type { DbDocument } from "@/types/database";

interface ApplicationDocumentsSectionProps {
  userId: string;
  applicationId: number | null;
  selectedDocumentIds?: string[];
  onSelectedDocumentIdsChange?: (documentIds: string[]) => void;
}

export function ApplicationDocumentsSection({
  userId,
  applicationId,
  selectedDocumentIds = [],
  onSelectedDocumentIdsChange,
}: ApplicationDocumentsSectionProps) {
  const isStaged = applicationId === null;

  const [allDocuments, setAllDocuments] = useState<DbDocument[]>([]);
  const [attachedIds, setAttachedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedToAttach, setSelectedToAttach] = useState("");
  const [isAttaching, setIsAttaching] = useState(false);
  const [detachingId, setDetachingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<DbDocument | null>(
    null
  );

  useEffect(() => {
    let active = true;

    const load = async () => {
      await Promise.resolve();
      const supabase = createClient();
      if (!supabase) {
        if (active) {
          setError("Supabase is not configured.");
          setIsLoading(false);
        }
        return;
      }

      try {
        const documents = await listDocuments(supabase, userId);
        const linked =
          applicationId !== null
            ? await listApplicationDocuments(supabase, userId, applicationId)
            : [];
        if (!active) return;

        setAllDocuments(() => {
          const map = new Map(documents.map((document) => [document.id, document]));
          for (const document of linked) {
            if (!map.has(document.id)) map.set(document.id, document);
          }
          return Array.from(map.values());
        });
        if (applicationId !== null) {
          setAttachedIds(linked.map((document) => document.id));
        }
        setError(null);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load documents."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [userId, applicationId]);

  const linkedIds = isStaged ? selectedDocumentIds : attachedIds;

  const linkedDocuments = useMemo(
    () => allDocuments.filter((document) => linkedIds.includes(document.id)),
    [allDocuments, linkedIds]
  );

  const availableDocuments = useMemo(
    () => allDocuments.filter((document) => !linkedIds.includes(document.id)),
    [allDocuments, linkedIds]
  );

  const updateSelectedIds = (ids: string[]) => {
    setSelectedToAttach("");
    onSelectedDocumentIdsChange?.(Array.from(new Set(ids)));
  };

  const handleAttachExisting = async () => {
    if (!selectedToAttach) return;
    const document = allDocuments.find((item) => item.id === selectedToAttach);
    if (!document) return;

    setError(null);
    setSuccess(null);

    if (isStaged) {
      updateSelectedIds([...linkedIds, document.id]);
      setSuccess(`Selected "${document.title}" for this application.`);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setIsAttaching(true);
    try {
      await attachDocumentToApplication(
        supabase,
        userId,
        applicationId,
        document.id
      );
      setAttachedIds((previous) =>
        previous.includes(document.id)
          ? previous
          : [...previous, document.id]
      );
      setSelectedToAttach("");
      setSuccess(`Attached "${document.title}".`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to attach document."
      );
    } finally {
      setIsAttaching(false);
    }
  };

  const handleUploaded = async (created: DbDocument) => {
    setIsUploadOpen(false);
    setError(null);
    setSuccess(null);
    setAllDocuments((previous) =>
      previous.some((document) => document.id === created.id)
        ? previous
        : [created, ...previous]
    );

    if (isStaged) {
      updateSelectedIds([...linkedIds, created.id]);
      setSuccess(`Uploaded and selected "${created.title}".`);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setIsAttaching(true);
    try {
      await attachDocumentToApplication(
        supabase,
        userId,
        applicationId,
        created.id
      );
      setAttachedIds((previous) =>
        previous.includes(created.id) ? previous : [...previous, created.id]
      );
      setSuccess(`Uploaded and attached "${created.title}".`);
    } catch (err) {
      setError(
        `Document uploaded to My Documents, but could not be attached: ${
          err instanceof Error ? err.message : "Unknown error"
        }`
      );
    } finally {
      setIsAttaching(false);
    }
  };

  const handleDetach = async (document: DbDocument) => {
    setError(null);
    setSuccess(null);

    if (isStaged) {
      updateSelectedIds(linkedIds.filter((id) => id !== document.id));
      setSuccess(`Removed "${document.title}" from this application.`);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setDetachingId(document.id);
    try {
      await detachDocumentFromApplication(
        supabase,
        userId,
        applicationId,
        document.id
      );
      setAttachedIds((previous) =>
        previous.filter((id) => id !== document.id)
      );
      setSuccess(
        `Detached "${document.title}". The original file remains in My Documents.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to detach document."
      );
    } finally {
      setDetachingId(null);
    }
  };

  const handleDownload = async (document: DbDocument) => {
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    setDownloadingId(document.id);
    setError(null);
    try {
      const fileName = getDocumentDownloadName(document);
      const url = await createDocumentSignedUrl(supabase, document, {
        expiresIn: 60,
        downloadFileName: fileName,
      });
      triggerFileDownload(url, fileName);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to download document."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-cat-cream/45 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-cat-brown">
          <Paperclip className="h-3.5 w-3.5" />
          Attached Documents
        </h3>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setSuccess(null);
            setIsUploadOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-semibold text-cat-text hover:bg-cat-peach/40"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload New
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3 text-xs font-medium text-cat-text"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-cat-sage bg-cat-sage/45 p-3 text-xs font-medium text-cat-text"
        >
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cat-brown" />
          <span>{success}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-cat-orange" />
          Loading documents...
        </div>
      ) : (
        <>
          {linkedDocuments.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No documents attached yet. Select an existing document or upload
              a new one.
            </p>
          ) : (
            <ul className="space-y-2">
              {linkedDocuments.map((document) => {
                const extension = getDocumentFileExtension(document);
                const isDetaching = detachingId === document.id;
                const isDownloading = downloadingId === document.id;

                return (
                  <li
                    key={document.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-card px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cat-peach/60 text-cat-brown">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-cat-text">
                          {document.title}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {document.document_type}
                          {extension ? ` · ${extension.toUpperCase()}` : ""}
                          {" · "}
                          {formatFileSize(document.file_size_bytes)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewDocument(document)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-cat-cream/50 px-2 py-1 text-[11px] font-semibold text-cat-text hover:bg-cat-peach/40"
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload(document)}
                        disabled={isDownloading}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-cat-cream/50 px-2 py-1 text-[11px] font-semibold text-cat-text hover:bg-cat-peach/40 disabled:opacity-60"
                      >
                        {isDownloading ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDetach(document)}
                        disabled={isDetaching}
                        className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 bg-cat-pink/35 px-2 py-1 text-[11px] font-semibold text-cat-text hover:bg-cat-pink/60 disabled:opacity-60"
                      >
                        {isDetaching ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <X className="h-3 w-3" />
                        )}
                        Detach
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-col gap-2 border-t border-border/80 pt-3 sm:flex-row">
            <select
              aria-label="Select an existing document to attach"
              value={selectedToAttach}
              onChange={(e) => setSelectedToAttach(e.target.value)}
              disabled={isAttaching || availableDocuments.length === 0}
              className="w-full rounded-xl border border-input bg-card px-3 py-2 text-xs font-medium text-cat-text focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
            >
              <option value="">
                {availableDocuments.length === 0
                  ? "No more documents in My Documents"
                  : "Select from My Documents..."}
              </option>
              {availableDocuments.map((document) => (
                <option key={document.id} value={document.id}>
                  {document.title} ({document.document_type})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleAttachExisting()}
              disabled={!selectedToAttach || isAttaching}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-cat-orange px-3.5 py-2 text-xs font-bold text-cat-text shadow-xs hover:bg-cat-orange/90 disabled:opacity-60"
            >
              {isAttaching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Paperclip className="h-3.5 w-3.5" />
              )}
              Attach
            </button>
          </div>
        </>
      )}

      {isUploadOpen && (
        <DocumentFormModal
          userId={userId}
          initialDocument={null}
          onClose={() => setIsUploadOpen(false)}
          onSaved={handleUploaded}
        />
      )}

      {previewDocument && (
        <DocumentPreviewModal
          document={previewDocument}
          onClose={() => setPreviewDocument(null)}
        />
      )}
    </section>
  );
}
