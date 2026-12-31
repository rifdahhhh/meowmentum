import type { Metadata } from "next";
import { AnalyticsManager } from "@/components/analytics/analytics-manager";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Understand your job search progress with clear, real metrics.",
};

export default function AnalyticsPage() {
  return <AnalyticsManager />;
}
