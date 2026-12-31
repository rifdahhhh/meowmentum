"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Minus,
  Plus,
  X,
} from "lucide-react";
import {
  createDocumentSignedUrl,
} from "@/lib/documents-service";
import {
  formatFileSize,
  getDocumentDownloadName,
  getDocumentFileExtension,
  getDocumentKind,
  triggerFileDownload,
} from "@/lib/documents";
import { createClient } from "@/lib/supabase/client";
import type { DbDocument } from "@/types/database";

interface DocumentPreviewModalProps {
  document: DbDocument;
  onClose: () => void;
}

const ZOOM_OPTIONS = [50, 75, 100, 125, 150, 175, 200];

function DocumentPreviewContent({
  document,
  onClose,
}: DocumentPreviewModalProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const kind = getDocumentKind(document);
  const extension = getDocumentFileExtension(document);

  useEffect(() => {
    let active = true;

    const loadUrl = async () => {
      await Promise.resolve();
      if (!document.storage_path && !document.file_url) {
        if (active) {
          setError("This document has no stored file.");
          setIsLoading(false);
        }
        return;
      }

      const supabase = createClient();
      if (document.storage_path && !supabase) {
        if (active) {
          setError("Supabase is not configured.");
          setIsLoading(false);
        }
        return;
      }

      try {
        const url = await createDocumentSignedUrl(
          supabase!,
          document,
          { expiresIn: 3600 }
        );
        if (active) {
          setSignedUrl(url);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to prepare document preview."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadUrl();
    return () => {
      active = false;
    };
  }, [document, retryToken]);

  const retry = () => {
    setIsLoading(true);
    setError(null);
    setRetryToken((value) => value + 1);
  };

  const handleDownload = async () => {
    setDownloadError(null);
    setIsDownloading(true);
    try {
      const supabase = createClient();
      if (document.storage_path && !supabase) {
        throw new Error("Supabase is not configured.");
      }
      const downloadName = getDocumentDownloadName(document);
      const url = await createDocumentSignedUrl(supabase!, document, {
        expiresIn: 60,
        downloadFileName: downloadName,
      });
      triggerFileDownload(url, downloadName);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Failed to download document."
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const changeZoom = (nextZoom: number) => {
    setZoom(Math.min(200, Math.max(50, nextZoom)));
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close document preview backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-cat-text/45 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="document-preview-title"
        className="relative z-10 flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2
              id="document-preview-title"
              className="truncate font-display text-lg font-extrabold text-cat-text"
            >
              {document.title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {document.document_type}
              {extension ? ` · ${extension.toUpperCase()}` : ""}
              {document.file_size_bytes !== null
                ? ` · ${formatFileSize(document.file_size_bytes)}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-cat-text hover:bg-cat-peach/40 disabled:opacity-60"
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
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              aria-label="Close document preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {downloadError && (
          <div
            role="alert"
            className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3 text-xs font-medium text-cat-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <span>{downloadError}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[360px] items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
            Preparing preview...
          </div>
        ) : error ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 p-8 text-center">
            <AlertCircle className="h-9 w-9 text-cat-orange" />
            <p className="text-sm font-medium text-cat-text">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-cat-text hover:bg-cat-peach/40"
            >
              Try Again
            </button>
          </div>
        ) : kind === "pdf" && signedUrl ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-cat-cream/70 px-5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Page
                </span>
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                  className="rounded-lg border border-border bg-card p-1.5 text-cat-text hover:bg-cat-peach/40 disabled:opacity-50"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={page}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    setPage(Number.isNaN(parsed) ? 1 : Math.max(1, parsed));
                  }}
                  aria-label="Page number"
                  className="w-16 rounded-lg border border-input bg-card px-2 py-1 text-center text-xs font-semibold text-cat-text focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
                />
                <button
                  type="button"
                  onClick={() => setPage((value) => value + 1)}
                  className="rounded-lg border border-border bg-card p-1.5 text-cat-text hover:bg-cat-peach/40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Zoom
                </span>
                <button
                  type="button"
                  onClick={() => changeZoom(zoom - 25)}
                  disabled={zoom <= 50}
                  className="rounded-lg border border-border bg-card p-1.5 text-cat-text hover:bg-cat-peach/40 disabled:opacity-50"
                  aria-label="Zoom out"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <select
                  value={zoom}
                  onChange={(e) => changeZoom(Number(e.target.value))}
                  aria-label="Zoom level"
                  className="rounded-lg border border-input bg-card px-2 py-1 text-xs font-semibold text-cat-text focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/30"
                >
                  {ZOOM_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}%
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => changeZoom(zoom + 25)}
                  disabled={zoom >= 200}
                  className="rounded-lg border border-border bg-card p-1.5 text-cat-text hover:bg-cat-peach/40 disabled:opacity-50"
                  aria-label="Zoom in"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <iframe
              key={`${page}-${zoom}`}
              title={`PDF preview of ${document.title}`}
              src={`${signedUrl}#page=${page}&zoom=${zoom}`}
              className="h-[66vh] min-h-[420px] w-full bg-cat-cream/40"
            />
          </>
        ) : (
          <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cat-peach/60 text-cat-brown">
              <FileText className="h-7 w-7" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-cat-text">
                Inline preview is not available for this format
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Word documents can be downloaded and opened with Microsoft Word
                or a compatible document viewer.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs hover:bg-cat-orange/90 disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download {document.file_name ?? document.title}
            </button>
          </div>
        )}
      </div>
    </div>,
    globalThis.document.body
  );
}

export function DocumentPreviewModal(props: DocumentPreviewModalProps) {
  return <DocumentPreviewContent key={props.document.id} {...props} />;
}
