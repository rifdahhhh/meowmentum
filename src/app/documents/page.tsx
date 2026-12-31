import type { Metadata } from "next";
import { DocumentsManager } from "@/components/documents/documents-manager";

export const metadata: Metadata = {
  title: "My Documents",
  description: "Keep your CVs, cover letters, and portfolio files organized.",
};

export default function DocumentsPage() {
  return <DocumentsManager />;
}
