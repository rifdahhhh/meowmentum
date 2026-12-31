"use client";

import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Loader2, Upload, X } from "lucide-react";
import {
  updateDocument,
  uploadDocument,
} from "@/lib/documents-service";
import {
  formatFileSize,
  validateDocumentFile,
} from "@/lib/documents";
import { createClient } from "@/lib/supabase/client";
import {
  DOCUMENT_CATEGORIES,
  MAX_DOCUMENT_SIZE_BYTES,
  type DocumentCategory,
} from "@/types/document";
import type { DbDocument } from "@/types/database";

interface DocumentFormModalProps {
  userId: string;
  initialDocument: DbDocument | null;
  defaultCategory?: DocumentCategory;
  onClose: () => void;
  onSaved: (document: DbDocument) => void | Promise<void>;
}

const FILE_ACCEPT =
  ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function DocumentFormModal({
  userId,
  initialDocument,
  defaultCategory = "CV/Resume",
  onClose,
  onSaved,
}: DocumentFormModalProps) {
  const isEditing = initialDocument !== null;

  const [title, setTitle] = useState(initialDocument?.title ?? "");
  const [category, setCategory] = useState<DocumentCategory>(
    initialDocument?.document_type ?? defaultCategory
  );
  const [description, setDescription] = useState(
    initialDocument?.description ?? ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setError(null);

    if (!title.trim()) {
      setError("Document name is required.");
      return;
    }

    if (!isEditing && !selectedFile) {
      setError("Please choose a PDF, DOCX, or DOC file to upload.");
      return;
    }

    if (selectedFile) {
      const validationError = validateDocumentFile(selectedFile);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }

    const input = {
      title: title.trim(),
      document_type: category,
      description: description.trim() || null,
    };

    setIsSubmitting(true);
    try {
      const saved = initialDocument
        ? await updateDocument(
            supabase,
            userId,
            initialDocument,
            input,
            selectedFile ?? undefined
          )
        : await uploadDocument(supabase, userId, input, selectedFile!);
      await onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save document."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close document form backdrop"
        onClick={onClose}
        disabled={isSubmitting}
        className="fixed inset-0 bg-cat-text/40 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="document-form-title"
        className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2
              id="document-form-title"
              className="font-display text-xl font-extrabold text-cat-text"
            >
              {isEditing ? "Edit Document" : "Upload Document"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isEditing
                ? "Update metadata or replace this document's file."
                : "Add a document to your private library."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close document form"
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

          <div className="space-y-1.5">
            <label htmlFor="document-title" className={labelClass}>
              Document Name *
            </label>
            <input
              id="document-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Frontend CV 2026"
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="document-category" className={labelClass}>
              Category
            </label>
            <select
              id="document-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              disabled={isSubmitting}
              className={inputClass}
            >
              {DOCUMENT_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="document-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="document-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes about this document version..."
              disabled={isSubmitting}
              className={inputClass}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="document-file" className={labelClass}>
              {isEditing ? "Replace File" : "File *"}
            </label>
            <input
              id="document-file"
              type="file"
              accept={FILE_ACCEPT}
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              disabled={isSubmitting}
              className="block w-full cursor-pointer rounded-xl border border-input bg-cat-cream/60 text-xs text-cat-text file:mr-3 file:cursor-pointer file:rounded-l-xl file:border-0 file:bg-cat-peach/70 file:px-3 file:py-2.5 file:text-xs file:font-semibold file:text-cat-text hover:file:bg-cat-peach disabled:opacity-60"
            />
            <p className="text-[11px] text-muted-foreground">
              PDF, DOCX, or DOC · up to {formatFileSize(MAX_DOCUMENT_SIZE_BYTES)}
            </p>
            {isEditing && initialDocument?.file_name && !selectedFile && (
              <p className="text-[11px] text-muted-foreground">
                Current file:{" "}
                <span className="font-medium text-cat-text">
                  {initialDocument.file_name}
                </span>
              </p>
            )}
            {selectedFile && (
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-cat-text">
                <Upload className="h-3.5 w-3.5 text-cat-orange" />
                {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </p>
            )}
          </div>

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
                  : "Upload Document"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    globalThis.document.body
  );
}
