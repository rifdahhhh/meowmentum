"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  FileText,
  Kanban,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Settings,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import {
  CatMascotLogo,
  PawPrintIcon,
  SleepingCatAccent,
} from "@/components/cat-decor";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Applications", href: "/applications", icon: BriefcaseBusiness },
  { label: "My Documents", href: "/documents", icon: FileText },
  { label: "Job Importer", href: "/importer", icon: Sparkles },
  { label: "Kanban Board", href: "/kanban", icon: Kanban },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;

interface AppShellProps {
  children: ReactNode;
}

function AppFooter() {
  return (
    <footer className="border-t border-border/70 bg-cat-cream/60 px-4 py-4 text-[11px] text-muted-foreground sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-2 text-center">
        <p className="font-medium">
          © 2026 Meowmentum · Made with ♡ by Rifdah
        </p>
        <details className="w-full max-w-lg text-left sm:text-center">
          <summary className="cursor-pointer list-none rounded-lg px-2 py-0.5 text-[11px] font-semibold text-cat-brown transition-colors hover:text-cat-text focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            About Meowmentum
          </summary>
          <dl className="mt-2 grid gap-1.5 rounded-xl border border-border/70 bg-card/80 p-3 text-[11px] shadow-xs sm:grid-cols-2 sm:text-left">
            <div>
              <dt className="font-semibold text-cat-text">Product</dt>
              <dd>Meowmentum</dd>
            </div>
            <div>
              <dt className="font-semibold text-cat-text">Created by</dt>
              <dd>Rifdah Hansya Rofifah</dd>
            </div>
            <div>
              <dt className="font-semibold text-cat-text">Purpose</dt>
              <dd>Personal Job Application Management</dd>
            </div>
            <div>
              <dt className="font-semibold text-cat-text">Motto</dt>
              <dd>Progress, not purrfection.</dd>
            </div>
          </dl>
        </details>
      </div>
    </footer>
  );
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isAuthRoute = pathname === "/login" || pathname === "/register";

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  };

  if (isAuthRoute) {
    return (
      <div className="flex min-h-screen flex-1 flex-col bg-cat-cream text-cat-text">
        <header className="flex h-16 items-center justify-between border-b border-border bg-cat-cream/90 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CatMascotLogo className="h-9 w-9" />
            <span className="font-display text-lg font-extrabold text-cat-text">
              Meowmentum
            </span>
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-cat-text shadow-xs transition-colors hover:bg-cat-peach/50 sm:text-sm"
          >
            Back to Dashboard
          </Link>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center p-4 sm:p-6">
          {children}
        </main>
        <AppFooter />
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-card px-4 py-5">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-1">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CatMascotLogo className="h-10 w-10 shrink-0" />
            <div>
              <span className="block font-display text-lg font-extrabold leading-tight text-cat-text">
                Meowmentum
              </span>
              <span className="block text-xs font-medium text-muted-foreground">
                Your little steps matter.
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-cat-peach/80 font-semibold text-cat-text shadow-xs"
                    : "text-muted-foreground hover:bg-cat-cream hover:text-cat-text"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors",
                      active
                        ? "text-cat-brown"
                        : "text-muted-foreground group-hover:text-cat-orange"
                    )}
                  />
                  {item.label}
                </span>
                {active && (
                  <PawPrintIcon className="h-3.5 w-3.5 text-cat-orange" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Cozy cat encouragement footer */}
      <div className="mt-6 rounded-2xl border border-border bg-cat-cream/90 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-wider text-cat-brown">
              Daily Purr-sistence
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Progress, not purrfection. One paw at a time, one step closer.
            </p>
          </div>
          <SleepingCatAccent className="h-10 w-16 shrink-0 animate-cat-bob" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-1 bg-cat-cream text-cat-text">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-cat-text/30 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-cat-cream/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex items-center justify-center rounded-xl border border-border bg-card p-2 text-cat-text shadow-xs hover:bg-cat-peach/40 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 lg:hidden">
              <CatMascotLogo className="h-8 w-8" />
              <span className="font-display text-base font-extrabold text-cat-text">
                Meowmentum
              </span>
            </div>
            <p className="hidden text-sm text-muted-foreground lg:block">
              Personal Job Application Workspace{" "}
              {user ? (
                <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-cat-sage/60 px-2.5 py-0.5 text-xs font-medium text-cat-text">
                  <UserCheck className="h-3 w-3" />
                  {user.email}
                </span>
              ) : (
                <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-cat-sage/50 px-2.5 py-0.5 text-xs font-medium text-cat-text">
                  Your little steps matter.
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isLoading ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Checking session...</span>
              </span>
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={isSigningOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-cat-text shadow-xs transition-colors hover:bg-cat-pink/50 disabled:opacity-60 sm:text-sm"
              >
                {isSigningOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5 text-cat-brown" />
                )}
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-cat-text shadow-xs transition-colors hover:bg-cat-peach/50 sm:text-sm"
              >
                <LogIn className="h-3.5 w-3.5 text-cat-brown" />
                <span>Sign In</span>
              </Link>
            )}

            <Link
              href="/importer"
              className="hidden items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-cat-text shadow-xs transition-colors hover:bg-cat-peach/50 sm:inline-flex sm:text-sm"
            >
              <Sparkles className="h-3.5 w-3.5 text-cat-orange" />
              <span>Import Job</span>
            </Link>
            <Link
              href="/applications"
              className="inline-flex items-center gap-1.5 rounded-xl bg-cat-orange px-3.5 py-2 text-xs font-semibold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Track Role</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
        <AppFooter />
      </div>
    </div>
  );
}
