import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DOCUMENTS_BUCKET,
  getCanonicalMimeType,
  sanitizeStorageFileName,
  validateDocumentFile,
} from "@/lib/documents";
import type {
  DocumentCategory,
} from "@/types/document";
import type {
  DbApplication,
  DbApplicationDocument,
  DbDocument,
} from "@/types/database";

export interface DocumentInput {
  title: string;
  document_type: DocumentCategory;
  description: string | null;
}

export interface DocumentUsageApplication {
  id: number;
  role: string;
  company: string;
}

export interface DocumentWithUsage {
  document: DbDocument;
  applications: DocumentUsageApplication[];
}

type ApplicationSummary = Pick<DbApplication, "id" | "role" | "company">;

function createDocumentId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getStoragePath(userId: string, documentId: string, fileName: string): string {
  return `${userId}/${documentId}/${Date.now()}-${sanitizeStorageFileName(fileName)}`;
}

async function removeStorageFile(
  supabase: SupabaseClient,
  storagePath: string
): Promise<string | null> {
  try {
    const { error } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .remove([storagePath]);
    return error ? error.message : null;
  } catch (err) {
    return err instanceof Error ? err.message : "Storage cleanup failed.";
  }
}

export async function listDocuments(
  supabase: SupabaseClient,
  userId: string
): Promise<DbDocument[]> {
  const { data, error } = await supabase
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbDocument[] | null) ?? [];
}

export async function listDocumentsWithUsage(
  supabase: SupabaseClient,
  userId: string
): Promise<DocumentWithUsage[]> {
  const [documentsResult, attachmentsResult, applicationsResult] =
    await Promise.all([
      supabase
        .from("documents")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("application_documents")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      supabase
        .from("applications")
        .select("id, role, company")
        .eq("user_id", userId),
    ]);

  if (documentsResult.error) throw new Error(documentsResult.error.message);
  if (attachmentsResult.error) throw new Error(attachmentsResult.error.message);
  if (applicationsResult.error) throw new Error(applicationsResult.error.message);

  const documents = (documentsResult.data as DbDocument[] | null) ?? [];
  const attachments =
    (attachmentsResult.data as DbApplicationDocument[] | null) ?? [];
  const applications =
    (applicationsResult.data as ApplicationSummary[] | null) ?? [];

  const applicationMap = new Map(
    applications.map((application) => [application.id, application])
  );
  const usageMap = new Map<string, DocumentUsageApplication[]>();

  for (const attachment of attachments) {
    const application = applicationMap.get(attachment.application_id);
    if (!application) continue;
    const current = usageMap.get(attachment.document_id) ?? [];
    if (!current.some((item) => item.id === application.id)) {
      current.push(application);
      usageMap.set(attachment.document_id, current);
    }
  }

  return documents.map((document) => ({
    document,
    applications: usageMap.get(document.id) ?? [],
  }));
}

export async function uploadDocument(
  supabase: SupabaseClient,
  userId: string,
  input: DocumentInput,
  file: File
): Promise<DbDocument> {
  const title = input.title.trim();
  if (!title) throw new Error("Document name is required.");

  const validationError = validateDocumentFile(file);
  if (validationError) throw new Error(validationError);

  const documentId = createDocumentId();
  const storagePath = getStoragePath(userId, documentId, file.name);
  const mimeType = getCanonicalMimeType(file);

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, file, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to upload file: ${uploadError.message}`);
  }

  const { data, error } = await supabase
    .from("documents")
    .insert({
      id: documentId,
      user_id: userId,
      application_id: null,
      title,
      document_type: input.document_type,
      description: input.description?.trim() || null,
      file_name: file.name,
      file_url: null,
      storage_path: storagePath,
      file_size_bytes: file.size,
      mime_type: mimeType,
      is_default_cv: false,
    })
    .select("*")
    .single();

  if (error || !data) {
    await removeStorageFile(supabase, storagePath);
    throw new Error(error?.message ?? "Failed to save document metadata.");
  }

  return data as DbDocument;
}

export async function updateDocument(
  supabase: SupabaseClient,
  userId: string,
  existing: DbDocument,
  input: DocumentInput,
  replacementFile?: File
): Promise<DbDocument> {
  const title = input.title.trim();
  if (!title) throw new Error("Document name is required.");

  let newStoragePath: string | null = null;
  let mimeType: string | null = null;

  if (replacementFile) {
    const validationError = validateDocumentFile(replacementFile);
    if (validationError) throw new Error(validationError);

    newStoragePath = getStoragePath(userId, existing.id, replacementFile.name);
    mimeType = getCanonicalMimeType(replacementFile);

    const { error: uploadError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .upload(newStoragePath, replacementFile, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Failed to upload replacement file: ${uploadError.message}`);
    }
  }

  const updatePayload: Record<string, unknown> = {
    title,
    document_type: input.document_type,
    description: input.description?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  if (replacementFile && newStoragePath && mimeType) {
    updatePayload.file_name = replacementFile.name;
    updatePayload.file_url = null;
    updatePayload.storage_path = newStoragePath;
    updatePayload.file_size_bytes = replacementFile.size;
    updatePayload.mime_type = mimeType;
  }

  const { data, error } = await supabase
    .from("documents")
    .update(updatePayload)
    .eq("id", existing.id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    if (newStoragePath) {
      await removeStorageFile(supabase, newStoragePath);
    }
    throw new Error(error?.message ?? "Failed to update document.");
  }

  if (
    replacementFile &&
    existing.storage_path &&
    existing.storage_path !== newStoragePath
  ) {
    await removeStorageFile(supabase, existing.storage_path);
  }

  return data as DbDocument;
}

export async function deleteDocument(
  supabase: SupabaseClient,
  userId: string,
  documentId: string
): Promise<{ cleanupError: string | null }> {
  const { data: existing, error: fetchError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userId)
    .single();

  if (fetchError || !existing) {
    throw new Error(fetchError?.message ?? "Document not found.");
  }

  const document = existing as DbDocument;

  const { error: deleteError } = await supabase
    .from("documents")
    .delete()
    .eq("id", documentId)
    .eq("user_id", userId);

  if (deleteError) {
    throw new Error(deleteError.message);
  }

  if (!document.storage_path) {
    return { cleanupError: null };
  }

  const cleanupError = await removeStorageFile(
    supabase,
    document.storage_path
  );
  return {
    cleanupError: cleanupError ? `File cleanup failed: ${cleanupError}` : null,
  };
}

export async function setDefaultCv(
  supabase: SupabaseClient,
  userId: string,
  documentId: string,
  isDefault: boolean
): Promise<DbDocument> {
  const { data: targetData, error: targetError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userId)
    .single();

  if (targetError || !targetData) {
    throw new Error(targetError?.message ?? "Document not found.");
  }

  const target = targetData as DbDocument;
  if (isDefault && target.document_type !== "CV/Resume") {
    throw new Error("Only CV/Resume documents can be set as the default CV.");
  }

  const now = new Date().toISOString();

  if (!isDefault) {
    const { data, error } = await supabase
      .from("documents")
      .update({ is_default_cv: false, updated_at: now })
      .eq("id", documentId)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to update default CV.");
    }
    return data as DbDocument;
  }

  const { data: currentDefaults, error: defaultsError } = await supabase
    .from("documents")
    .select("id")
    .eq("user_id", userId)
    .eq("is_default_cv", true);

  if (defaultsError) throw new Error(defaultsError.message);

  const previousDefaultIds =
    ((currentDefaults as Array<Pick<DbDocument, "id">> | null) ?? []).map(
      (item) => item.id
    );

  const { error: unsetError } = await supabase
    .from("documents")
    .update({ is_default_cv: false, updated_at: now })
    .eq("user_id", userId)
    .eq("is_default_cv", true);

  if (unsetError) throw new Error(unsetError.message);

  const { data, error } = await supabase
    .from("documents")
    .update({ is_default_cv: true, updated_at: now })
    .eq("id", documentId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error || !data) {
    if (previousDefaultIds.length > 0) {
      await supabase
        .from("documents")
        .update({ is_default_cv: true, updated_at: now })
        .in("id", previousDefaultIds)
        .eq("user_id", userId);
    }
    throw new Error(error?.message ?? "Failed to update default CV.");
  }

  return data as DbDocument;
}

export async function createDocumentSignedUrl(
  supabase: SupabaseClient,
  document: Pick<DbDocument, "storage_path" | "file_url">,
  options?: { expiresIn?: number; downloadFileName?: string }
): Promise<string> {
  if (!document.storage_path) {
    if (document.file_url) return document.file_url;
    throw new Error("This document has no stored file.");
  }

  const expiresIn = options?.expiresIn ?? 3600;
  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(
      document.storage_path,
      expiresIn,
      options?.downloadFileName
        ? { download: options.downloadFileName }
        : undefined
    );

  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? "Failed to create signed document URL.");
  }

  return data.signedUrl;
}

export async function listApplicationDocuments(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number
): Promise<DbDocument[]> {
  const { data: links, error: linksError } = await supabase
    .from("application_documents")
    .select("*")
    .eq("user_id", userId)
    .eq("application_id", applicationId)
    .order("created_at", { ascending: true });

  if (linksError) throw new Error(linksError.message);

  const attachments = (links as DbApplicationDocument[] | null) ?? [];
  if (attachments.length === 0) return [];

  const documentIds = attachments.map((item) => item.document_id);
  const { data: documents, error: documentsError } = await supabase
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .in("id", documentIds);

  if (documentsError) throw new Error(documentsError.message);

  const documentMap = new Map(
    ((documents as DbDocument[] | null) ?? []).map((document) => [
      document.id,
      document,
    ])
  );

  return attachments
    .map((attachment) => documentMap.get(attachment.document_id))
    .filter((document): document is DbDocument => Boolean(document));
}

export async function attachDocumentToApplication(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number,
  documentId: string
): Promise<void> {
  const { data: application, error: applicationError } = await supabase
    .from("applications")
    .select("id")
    .eq("id", applicationId)
    .eq("user_id", userId)
    .single();

  if (applicationError || !application) {
    throw new Error(applicationError?.message ?? "Application not found.");
  }

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("id")
    .eq("id", documentId)
    .eq("user_id", userId)
    .single();

  if (documentError || !document) {
    throw new Error(documentError?.message ?? "Document not found.");
  }

  const { error: insertError } = await supabase
    .from("application_documents")
    .insert({
      application_id: applicationId,
      document_id: documentId,
      user_id: userId,
    });

  if (insertError && insertError.code !== "23505") {
    throw new Error(insertError.message);
  }
}

export async function attachDocumentsToApplication(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number,
  documentIds: string[]
): Promise<void> {
  const uniqueIds = Array.from(new Set(documentIds));
  for (const documentId of uniqueIds) {
    await attachDocumentToApplication(
      supabase,
      userId,
      applicationId,
      documentId
    );
  }
}

export async function detachDocumentFromApplication(
  supabase: SupabaseClient,
  userId: string,
  applicationId: number,
  documentId: string
): Promise<void> {
  const { error } = await supabase
    .from("application_documents")
    .delete()
    .eq("user_id", userId)
    .eq("application_id", applicationId)
    .eq("document_id", documentId);

  if (error) throw new Error(error.message);
}
