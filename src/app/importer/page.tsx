import type { Metadata } from "next";
import { JobImporter } from "@/components/importer/job-importer";

export const metadata: Metadata = {
  title: "AI Job Importer",
  description: "Extract job details from a posting and add them to your tracker.",
};

export default function ImporterPage() {
  return <JobImporter />;
}
