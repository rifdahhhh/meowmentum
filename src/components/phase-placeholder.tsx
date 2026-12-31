import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft } from "lucide-react";
import { PawPrintIcon } from "@/components/cat-decor";

interface PhasePlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  highlights: string[];
}

export function PhasePlaceholder({
  title,
  description,
  icon: Icon,
  highlights,
}: PhasePlaceholderProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-medium text-cat-text shadow-xs transition-colors hover:bg-cat-peach/40"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-cat-yellow/70 px-3 py-1 text-xs font-semibold text-cat-text">
            <Icon className="h-3.5 w-3.5" />
            Phase 1 Foundation Route
          </div>
          <h2 className="font-display text-xl font-bold text-cat-text">
            This workspace is ready for its next phase
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Navigation and layout scaffolding are in place. Interactive features
            and persistent data for <strong>{title}</strong> will be built in an
            upcoming phase.
          </p>
          <ul className="grid gap-2.5 pt-2 sm:grid-cols-2">
            {highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-cat-cream/70 px-3.5 py-2.5 text-sm text-cat-text"
              >
                <PawPrintIcon className="mt-0.5 h-4 w-4 shrink-0 text-cat-orange" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
