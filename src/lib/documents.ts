import {
  ALLOWED_DOCUMENT_EXTENSIONS,
  DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  type AllowedDocumentExtension,
} from "@/types/document";
import type { DbDocument } from "@/types/database";

export const DOCUMENTS_BUCKET = "documents";

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) {
    return "Unknown size";
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getFileExtension(value: string): string {
  const cleanValue = value.split(/[?#]/)[0] ?? "";
  const baseName = cleanValue.split(/[\\/]/).pop() ?? "";
  const dotIndex = baseName.lastIndexOf(".");
  if (dotIndex < 0 || dotIndex === baseName.length - 1) return "";
  return baseName.slice(dotIndex + 1).toLowerCase();
}

export function getDocumentFileExtension(
  doc: Pick<DbDocument, "file_name" | "mime_type" | "storage_path" | "title">
): string {
  const fromName = getFileExtension(doc.file_name ?? "");
  if (fromName) return fromName;
  const fromPath = getFileExtension(doc.storage_path ?? "");
  if (fromPath) return fromPath;
  const fromTitle = getFileExtension(doc.title);
  if (fromTitle) return fromTitle;
  if (doc.mime_type === DOCUMENT_MIME_TYPES.pdf) return "pdf";
  if (doc.mime_type === DOCUMENT_MIME_TYPES.doc) return "doc";
  if (doc.mime_type === DOCUMENT_MIME_TYPES.docx) return "docx";
  return "";
}

export function getDocumentKind(
  doc: Pick<DbDocument, "file_name" | "mime_type" | "storage_path" | "title">
): "pdf" | "word" | "other" {
  const extension = getDocumentFileExtension(doc);
  if (extension === "pdf" || doc.mime_type === DOCUMENT_MIME_TYPES.pdf) {
    return "pdf";
  }
  if (
    extension === "doc" ||
    extension === "docx" ||
    doc.mime_type === DOCUMENT_MIME_TYPES.doc ||
    doc.mime_type === DOCUMENT_MIME_TYPES.docx
  ) {
    return "word";
  }
  return "other";
}

export function getDocumentDownloadName(
  doc: Pick<DbDocument, "file_name" | "storage_path" | "title">
): string {
  if (doc.file_name?.trim()) return doc.file_name.trim();
  const extension = getFileExtension(doc.storage_path ?? "");
  if (extension) return `${doc.title}.${extension}`;
  return doc.title;
}

export function getCanonicalMimeType(file: File): string {
  const extension = getFileExtension(file.name);
  if (extension === "pdf") return DOCUMENT_MIME_TYPES.pdf;
  if (extension === "docx") return DOCUMENT_MIME_TYPES.docx;
  if (extension === "doc") return DOCUMENT_MIME_TYPES.doc;
  return file.type || "application/octet-stream";
}

export function validateDocumentFile(file: File | null): string | null {
  if (!file) return "Please choose a file.";
  if (file.size <= 0) return "The selected file is empty.";
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return `File is too large. Maximum size is ${formatFileSize(
      MAX_DOCUMENT_SIZE_BYTES
    )}.`;
  }

  const extension = getFileExtension(file.name);
  if (
    !ALLOWED_DOCUMENT_EXTENSIONS.includes(
      extension as AllowedDocumentExtension
    )
  ) {
    return "Only PDF, DOCX, and DOC files are supported.";
  }

  const expectedMime = DOCUMENT_MIME_TYPES[extension as AllowedDocumentExtension];
  if (
    file.type &&
    file.type !== expectedMime &&
    file.type !== "application/octet-stream"
  ) {
    return `The file type does not match the .${extension} extension.`;
  }

  return null;
}

export function sanitizeStorageFileName(fileName: string): string {
  const normalized = fileName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[._]+/, "");
  return normalized || "document";
}

export function triggerFileDownload(url: string, fileName: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
