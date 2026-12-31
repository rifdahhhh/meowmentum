import type { Metadata } from "next";
import { SettingsManager } from "@/components/settings/settings-manager";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your profile, job preferences, reminders, and default CV.",
};

export default function SettingsPage() {
  return <SettingsManager />;
}
