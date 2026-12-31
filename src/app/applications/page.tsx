import type { Metadata } from "next";
import { ApplicationsManager } from "@/components/applications/applications-manager";

export const metadata: Metadata = {
  title: "Applications",
  description: "Track and manage your job applications in one cozy workspace.",
};

export default function ApplicationsPage() {
  return <ApplicationsManager />;
}
