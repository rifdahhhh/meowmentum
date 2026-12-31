"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Lock, Mail } from "lucide-react";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

interface AuthFormProps {
  mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const validate = (): string | null => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return "Please enter a valid email address.";
    }
    if (password.length < 6) {
      return "Password must be at least 6 characters long.";
    }
    if (isRegister && password !== confirmPassword) {
      return "Passwords do not match.";
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const validationError = validate();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorMessage(
        "Supabase is not configured yet. Add your project URL and anon key to .env.local first."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMessage(error.message);
          return;
        }
        if (data.session) {
          router.push("/");
          router.refresh();
          return;
        }
        setSuccessMessage(
          "Account created! Check your email inbox to confirm your address before signing in."
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMessage(error.message);
          return;
        }
        router.push("/");
        router.refresh();
      }
    } catch {
      setErrorMessage("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center py-6 sm:py-10">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-24 w-24 rotate-12 text-cat-peach/45" />

        <div className="relative z-10 space-y-6">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <CatMascotLogo className="h-16 w-16" />
            <p className="mt-2 font-display text-sm font-extrabold uppercase tracking-[0.18em] text-cat-brown">
              Meowmentum
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-cat-text">
              {isRegister
                ? "Create your Meowmentum account"
                : "Welcome back to Meowmentum"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isRegister
                ? "Your little steps matter. Start organizing your job applications in your own private workspace."
                : "Progress, not purrfection. Sign in with your email and password to pick up where you left off."}
            </p>
          </div>

          {/* Unconfigured env notice */}
          {!configured && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-cat-orange/50 bg-cat-yellow/40 p-3.5 text-xs text-cat-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-cat-brown" />
              <p>
                Supabase credentials are still set to placeholders in{" "}
                <code className="rounded bg-card px-1 py-0.5 font-mono">
                  .env.local
                </code>
                . Update them to enable live authentication.
              </p>
            </div>
          )}

          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-cat-pink/50 p-3.5 text-xs font-medium text-cat-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Success Alert */}
          {successMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-cat-sage bg-cat-sage/40 p-3.5 text-xs font-medium text-cat-text"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cat-brown" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-input bg-cat-cream/60 py-2.5 pl-10 pr-3.5 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-input bg-cat-cream/60 py-2.5 pl-10 pr-3.5 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
                />
              </div>
            </div>

            {isRegister && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="auth-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-input bg-cat-cream/60 py-2.5 pl-10 pr-3.5 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:opacity-60"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-cat-orange px-4 py-2.5 text-sm font-bold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting
                ? isRegister
                  ? "Creating account..."
                  : "Signing in..."
                : isRegister
                  ? "Create Account"
                  : "Sign In"}
            </button>
          </form>

          {/* Footer switch */}
          <p className="text-center text-xs text-muted-foreground">
            {isRegister ? (
              <>
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-cat-brown underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to Meowmentum?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-cat-brown underline-offset-4 hover:underline"
                >
                  Create an account
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
