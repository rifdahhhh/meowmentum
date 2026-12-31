import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { AuthProvider } from "@/components/auth-provider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "Meowmentum — Your little steps matter.",
    template: "%s · Meowmentum",
  },
  description:
    "Your little steps matter. Meowmentum is a cozy, cat-themed personal job application tracker for organizing applications, documents, interviews, and progress.",
  applicationName: "Meowmentum",
  authors: [{ name: "Rifdah Hansya Rofifah" }],
  creator: "Rifdah Hansya Rofifah",
  keywords: [
    "Meowmentum",
    "job application tracker",
    "job search",
    "career",
    "personal job management",
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-cat-cream text-cat-text flex flex-col selection:bg-cat-peach selection:text-cat-text">
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
