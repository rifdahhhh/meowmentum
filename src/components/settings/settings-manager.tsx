"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { CatMascotLogo, PawPrintIcon } from "@/components/cat-decor";
import { listDocuments, setDefaultCv } from "@/lib/documents-service";
import {
  REMINDER_CATEGORY_OPTIONS,
  WORK_MODEL_OPTIONS,
  addUniqueStringItem,
  createDefaultUserPreferences,
  normalizeEmploymentTypes,
  normalizeUserPreferences,
  normalizeWorkModels,
  sanitizeStringList,
  type PreferredWorkModel,
} from "@/lib/settings";
import {
  getUserPreferences,
  saveUserPreferences,
} from "@/lib/settings-service";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  EMPLOYMENT_TYPES,
  type EmploymentType,
} from "@/types/application";
import type { DbDocument, DbUserPreferences } from "@/types/database";

const inputClass =
  "w-full rounded-xl border border-input bg-cat-cream/60 px-3 py-2 text-sm text-cat-text placeholder:text-muted-foreground/70 focus:border-ring focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60";
const labelClass =
  "block text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-cat-orange px-4 py-2 text-sm font-bold text-cat-text shadow-xs transition-colors hover:bg-cat-orange/90 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-cat-cream px-4 py-2 text-sm font-semibold text-cat-text transition-colors hover:bg-cat-peach/50 disabled:cursor-not-allowed disabled:opacity-60";

type SettingsTabId =
  | "profile"
  | "job-preferences"
  | "notifications"
  | "default-document"
  | "account";

const SETTINGS_TABS: ReadonlyArray<{
  id: SettingsTabId;
  label: string;
  icon: typeof UserCheck;
}> = [
  { id: "profile", label: "Profile", icon: UserCheck },
  { id: "job-preferences", label: "Job Preferences", icon: BriefcaseBusiness },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "default-document", label: "Default Document", icon: FileText },
  { id: "account", label: "Account & Security", icon: Lock },
];

type Feedback = { type: "success" | "error"; message: string } | null;

type ReminderKey = (typeof REMINDER_CATEGORY_OPTIONS)[number]["key"];

function FeedbackAlert({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  const isSuccess = feedback.type === "success";
  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium text-cat-text",
        isSuccess
          ? "border-cat-sage bg-cat-sage/40"
          : "border-destructive/30 bg-cat-pink/50"
      )}
    >
      {isSuccess ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cat-brown" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      )}
      <span>{feedback.message}</span>
    </div>
  );
}

export function SettingsManager() {
  const {
    user,
    isLoading: authLoading,
    isConfigured,
    signOut,
  } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<SettingsTabId>("profile");
  const [preferences, setPreferences] = useState<DbUserPreferences | null>(
    null
  );
  const [documents, setDocuments] = useState<DbDocument[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [displayName, setDisplayName] = useState("");
  const [targetPositions, setTargetPositions] = useState<string[]>([]);
  const [preferredLocations, setPreferredLocations] = useState<string[]>([]);
  const [employmentTypes, setEmploymentTypes] = useState<EmploymentType[]>([]);
  const [workModels, setWorkModels] = useState<PreferredWorkModel[]>([]);
  const [positionDraft, setPositionDraft] = useState("");
  const [locationDraft, setLocationDraft] = useState("");
  const [reminderValues, setReminderValues] = useState<
    Record<ReminderKey, boolean>
  >({
    reminder_interviews: true,
    reminder_assessments: true,
    reminder_deadlines: true,
    reminder_follow_ups: true,
  });
  const [selectedDefaultCvId, setSelectedDefaultCvId] = useState("");

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<Feedback>(null);
  const [isSavingJobPreferences, setIsSavingJobPreferences] = useState(false);
  const [jobFeedback, setJobFeedback] = useState<Feedback>(null);
  const [isSavingNotifications, setIsSavingNotifications] = useState(false);
  const [notificationFeedback, setNotificationFeedback] =
    useState<Feedback>(null);
  const [isSavingDefaultCv, setIsSavingDefaultCv] = useState(false);
  const [defaultCvFeedback, setDefaultCvFeedback] = useState<Feedback>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutFeedback, setSignOutFeedback] = useState<Feedback>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (!user || !isConfigured) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setPreferences(null);
        setDocuments([]);
        setLoadError(null);
        setIsLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve().then(async () => {
      if (cancelled) return;
      const supabase = createClient();
      if (!supabase) {
        setLoadError("Supabase is not configured.");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError(null);

      try {
        const [preferenceRow, documentRows] = await Promise.all([
          getUserPreferences(supabase, user.id),
          listDocuments(supabase, user.id),
        ]);
        if (cancelled) return;

        const normalized = normalizeUserPreferences(
          preferenceRow ?? createDefaultUserPreferences(user.id)
        );
        const metadata = user.user_metadata as
          | Record<string, unknown>
          | undefined;
        const metadataName =
          typeof metadata?.display_name === "string"
            ? metadata.display_name
            : typeof metadata?.full_name === "string"
              ? metadata.full_name
              : "";

        setPreferences(normalized);
        setDocuments(documentRows);
        setDisplayName(normalized.display_name ?? metadataName);
        setTargetPositions(normalized.target_positions);
        setPreferredLocations(normalized.preferred_locations);
        setEmploymentTypes(normalized.employment_types);
        setWorkModels(normalizeWorkModels(normalized.work_models));
        setReminderValues({
          reminder_interviews: normalized.reminder_interviews,
          reminder_assessments: normalized.reminder_assessments,
          reminder_deadlines: normalized.reminder_deadlines,
          reminder_follow_ups: normalized.reminder_follow_ups,
        });
        setSelectedDefaultCvId(
          documentRows.find((document) => document.is_default_cv)?.id ?? ""
        );
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load settings."
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isConfigured, reloadNonce]);

  const cvDocuments = useMemo(
    () =>
      documents.filter((document) => document.document_type === "CV/Resume"),
    [documents]
  );
  const currentDefaultCv =
    cvDocuments.find((document) => document.is_default_cv) ?? null;
  const defaultCvDirty =
    selectedDefaultCvId !== (currentDefaultCv?.id ?? "");

  function handleRetry() {
    setPreferences(null);
    setLoadError(null);
    setIsLoading(true);
    setReloadNonce((value) => value + 1);
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || isSavingProfile) return;

    const trimmedName = displayName.trim();
    if (trimmedName.length > 80) {
      setProfileFeedback({
        type: "error",
        message: "Display name must be 80 characters or fewer.",
      });
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setProfileFeedback({
        type: "error",
        message: "Supabase is not configured.",
      });
      return;
    }

    setIsSavingProfile(true);
    setProfileFeedback(null);
    try {
      const saved = await saveUserPreferences(supabase, user.id, {
        display_name: trimmedName || null,
      });
      setPreferences((previous) =>
        normalizeUserPreferences({
          ...(previous ?? createDefaultUserPreferences(user.id)),
          ...saved,
        })
      );
      setDisplayName(saved.display_name ?? "");
      setProfileFeedback({
        type: "success",
        message: "Profile updated successfully.",
      });
    } catch (err) {
      setProfileFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to save profile.",
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  function handleAddPosition() {
    const value = positionDraft.trim();
    if (!value) return;
    setTargetPositions((previous) => addUniqueStringItem(previous, value));
    setPositionDraft("");
  }

  function handleAddLocation() {
    const value = locationDraft.trim();
    if (!value) return;
    setPreferredLocations((previous) => addUniqueStringItem(previous, value));
    setLocationDraft("");
  }

  function toggleEmploymentType(type: EmploymentType) {
    setEmploymentTypes((previous) =>
      previous.includes(type)
        ? previous.filter((item) => item !== type)
        : [...previous, type]
    );
  }

  function toggleWorkModel(model: PreferredWorkModel) {
    setWorkModels((previous) =>
      previous.includes(model)
        ? previous.filter((item) => item !== model)
        : [...previous, model]
    );
  }

  async function handleSaveJobPreferences(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (!user || isSavingJobPreferences) return;

    const supabase = createClient();
    if (!supabase) {
      setJobFeedback({
        type: "error",
        message: "Supabase is not configured.",
      });
      return;
    }

    const nextPositions = sanitizeStringList(targetPositions);
    const nextLocations = sanitizeStringList(preferredLocations);
    const nextEmploymentTypes = normalizeEmploymentTypes(employmentTypes);
    const nextWorkModels = normalizeWorkModels(workModels);

    setIsSavingJobPreferences(true);
    setJobFeedback(null);
    try {
      const saved = await saveUserPreferences(supabase, user.id, {
        target_positions: nextPositions,
        preferred_locations: nextLocations,
        employment_types: nextEmploymentTypes,
        work_models: nextWorkModels,
      });
      setPreferences((previous) =>
        normalizeUserPreferences({
          ...(previous ?? createDefaultUserPreferences(user.id)),
          ...saved,
        })
      );
      setTargetPositions(nextPositions);
      setPreferredLocations(nextLocations);
      setEmploymentTypes(nextEmploymentTypes);
      setWorkModels(nextWorkModels);
      setJobFeedback({
        type: "success",
        message: "Job preferences saved.",
      });
    } catch (err) {
      setJobFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to save job preferences.",
      });
    } finally {
      setIsSavingJobPreferences(false);
    }
  }

  async function handleSaveNotifications(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || isSavingNotifications) return;

    const supabase = createClient();
    if (!supabase) {
      setNotificationFeedback({
        type: "error",
        message: "Supabase is not configured.",
      });
      return;
    }

    setIsSavingNotifications(true);
    setNotificationFeedback(null);
    try {
      const saved = await saveUserPreferences(supabase, user.id, {
        reminder_interviews: reminderValues.reminder_interviews,
        reminder_assessments: reminderValues.reminder_assessments,
        reminder_deadlines: reminderValues.reminder_deadlines,
        reminder_follow_ups: reminderValues.reminder_follow_ups,
      });
      setPreferences((previous) =>
        normalizeUserPreferences({
          ...(previous ?? createDefaultUserPreferences(user.id)),
          ...saved,
        })
      );
      setReminderValues({
        reminder_interviews: saved.reminder_interviews,
        reminder_assessments: saved.reminder_assessments,
        reminder_deadlines: saved.reminder_deadlines,
        reminder_follow_ups: saved.reminder_follow_ups,
      });
      setNotificationFeedback({
        type: "success",
        message: "Notification preferences saved.",
      });
    } catch (err) {
      setNotificationFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to save notification preferences.",
      });
    } finally {
      setIsSavingNotifications(false);
    }
  }

  async function handleSaveDefaultCv() {
    if (!user || isSavingDefaultCv) return;
    if (!defaultCvDirty) return;

    const supabase = createClient();
    if (!supabase) {
      setDefaultCvFeedback({
        type: "error",
        message: "Supabase is not configured.",
      });
      return;
    }

    setIsSavingDefaultCv(true);
    setDefaultCvFeedback(null);
    try {
      if (!selectedDefaultCvId) {
        if (currentDefaultCv) {
          await setDefaultCv(supabase, user.id, currentDefaultCv.id, false);
        }
        setDocuments((previous) =>
          previous.map((document) => ({
            ...document,
            is_default_cv: false,
          }))
        );
        setSelectedDefaultCvId("");
        setDefaultCvFeedback({
          type: "success",
          message: "Default CV cleared.",
        });
      } else {
        const target = cvDocuments.find(
          (document) => document.id === selectedDefaultCvId
        );
        if (!target) {
          throw new Error("Selected CV could not be found.");
        }
        await setDefaultCv(supabase, user.id, target.id, true);
        setDocuments((previous) =>
          previous.map((document) => ({
            ...document,
            is_default_cv: document.id === target.id,
          }))
        );
        setSelectedDefaultCvId(target.id);
        setDefaultCvFeedback({
          type: "success",
          message: `"${target.title}" is now your default CV.`,
        });
      }
    } catch (err) {
      setDefaultCvFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to update default CV.",
      });
    } finally {
      setIsSavingDefaultCv(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isUpdatingPassword) return;

    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: "error",
        message: "Password must be at least 6 characters long.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        message: "Passwords do not match.",
      });
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setPasswordFeedback({
        type: "error",
        message: "Supabase is not configured.",
      });
      return;
    }

    setIsUpdatingPassword(true);
    setPasswordFeedback(null);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordFeedback({ type: "error", message: error.message });
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        message: "Password updated successfully.",
      });
    } catch (err) {
      setPasswordFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to update password.",
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutFeedback(null);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } catch (err) {
      setSignOutFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to sign out.",
      });
      setIsSigningOut(false);
    }
  }

  if (authLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
        Checking your session...
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <AlertCircle className="mx-auto h-10 w-10 text-cat-orange" />
        <h1 className="mt-3 font-display text-xl font-bold text-cat-text">
          Supabase Configuration Required
        </h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Update <code className="rounded bg-muted px-1 py-0.5">.env.local</code>{" "}
          with your Supabase project URL and anon key to manage settings.
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
        <PawPrintIcon className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-12 text-cat-peach/45" />
        <UserCheck className="mx-auto h-10 w-10 text-cat-orange" />
        <h1 className="mt-3 font-display text-xl font-bold text-cat-text">
          Sign in to manage your settings
        </h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Profile details, job preferences, reminders, and your default CV are
          private to your account.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link href="/login" className={primaryButtonClass}>
            <LogIn className="h-4 w-4" />
            Sign In
          </Link>
          <Link href="/register" className={secondaryButtonClass}>
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading || (!preferences && !loadError)) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your profile, job preferences, reminders, and default CV.
          </p>
        </div>
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-cat-orange" />
          Gathering your preferences...
        </div>
      </div>
    );
  }

  if (loadError || !preferences) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
          Settings
        </h1>
        <div className="rounded-2xl border border-destructive/30 bg-cat-pink/25 p-8 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-destructive" />
          <h2 className="mt-3 font-display text-lg font-bold text-cat-text">
            Could not load your settings
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {loadError ?? "Settings data is unavailable."}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className={cn(secondaryButtonClass, "mt-4")}
          >
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString()
    : null;

  const reminderControls = REMINDER_CATEGORY_OPTIONS.map((option) => ({
    ...option,
    checked: reminderValues[option.key],
    onChange: (checked: boolean) =>
      setReminderValues((previous) => ({
        ...previous,
        [option.key]: checked,
      })),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-cat-text sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, job preferences, reminders, and default CV.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card p-2 shadow-xs">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex min-w-max gap-1"
        >
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`settings-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`settings-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                  isActive
                    ? "bg-cat-peach/80 text-cat-text shadow-xs"
                    : "text-muted-foreground hover:bg-cat-cream hover:text-cat-text"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "profile" && (
        <section
          role="tabpanel"
          id="settings-panel-profile"
          aria-labelledby="settings-tab-profile"
          className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cat-peach/70 text-cat-brown">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-cat-text">
                Profile
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Update the name shown in your workspace profile.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="mt-5 space-y-4"
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="settings-display-name" className={labelClass}>
                  Display Name
                </label>
                <input
                  id="settings-display-name"
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="How should we address you?"
                  maxLength={80}
                  disabled={isSavingProfile}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="settings-profile-email" className={labelClass}>
                  Account Email
                </label>
                <input
                  id="settings-profile-email"
                  type="email"
                  value={user.email ?? ""}
                  readOnly
                  disabled
                  className={inputClass}
                />
              </div>
            </div>

            {memberSince && (
              <p className="text-xs text-muted-foreground">
                Member since {memberSince}
              </p>
            )}

            <FeedbackAlert feedback={profileFeedback} />

            <button
              type="submit"
              disabled={isSavingProfile}
              className={primaryButtonClass}
            >
              {isSavingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSavingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </section>
      )}

      {activeTab === "job-preferences" && (
        <section
          role="tabpanel"
          id="settings-panel-job-preferences"
          aria-labelledby="settings-tab-job-preferences"
          className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cat-yellow/70 text-cat-brown">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-cat-text">
                Job Preferences
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tell Meowmentum what kind of roles and arrangements you want.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveJobPreferences}
            className="mt-5 space-y-6"
            noValidate
          >
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="settings-target-position" className={labelClass}>
                  Target Job Positions
                </label>
                {targetPositions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No target positions added yet.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5">
                    {targetPositions.map((position) => (
                      <li
                        key={position}
                        className="inline-flex items-center gap-1.5 rounded-full bg-cat-peach/60 px-2.5 py-1 text-xs font-semibold text-cat-text"
                      >
                        {position}
                        <button
                          type="button"
                          onClick={() =>
                            setTargetPositions((previous) =>
                              previous.filter((item) => item !== position)
                            )
                          }
                          aria-label={`Remove target position ${position}`}
                          className="rounded-full p-0.5 text-muted-foreground hover:bg-card hover:text-cat-text"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    id="settings-target-position"
                    type="text"
                    value={positionDraft}
                    onChange={(event) => setPositionDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleAddPosition();
                      }
                    }}
                    placeholder="e.g. Frontend Engineer"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={handleAddPosition}
                    disabled={!positionDraft.trim()}
                    className={secondaryButtonClass}
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="settings-preferred-location" className={labelClass}>
                  Preferred Locations
                </label>
                {preferredLocations.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No preferred locations added yet.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5">
                    {preferredLocations.map((location) => (
                      <li
                        key={location}
                        className="inline-flex items-center gap-1.5 rounded-full bg-cat-sage/55 px-2.5 py-1 text-xs font-semibold text-cat-text"
                      >
                        {location}
                        <button
                          type="button"
                          onClick={() =>
                            setPreferredLocations((previous) =>
                              previous.filter((item) => item !== location)
                            )
                          }
                          aria-label={`Remove preferred location ${location}`}
                          className="rounded-full p-0.5 text-muted-foreground hover:bg-card hover:text-cat-text"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    id="settings-preferred-location"
                    type="text"
                    value={locationDraft}
                    onChange={(event) => setLocationDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleAddLocation();
                      }
                    }}
                    placeholder="e.g. Jakarta or Remote"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={handleAddLocation}
                    disabled={!locationDraft.trim()}
                    className={secondaryButtonClass}
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </div>
              </div>
            </div>

            <fieldset>
              <legend className={labelClass}>Employment Types</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {EMPLOYMENT_TYPES.map((type) => {
                  const checked = employmentTypes.includes(type);
                  return (
                    <label
                      key={type}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                        checked
                          ? "border-cat-orange/60 bg-cat-peach/50 text-cat-text"
                          : "border-border bg-cat-cream/50 text-muted-foreground hover:bg-cat-cream"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEmploymentType(type)}
                        className="h-4 w-4 accent-cat-orange"
                      />
                      {type}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className={labelClass}>Work Models</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {WORK_MODEL_OPTIONS.map((option) => {
                  const checked = workModels.includes(option.value);
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                        checked
                          ? "border-cat-orange/60 bg-cat-peach/50 text-cat-text"
                          : "border-border bg-cat-cream/50 text-muted-foreground hover:bg-cat-cream"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleWorkModel(option.value)}
                        className="h-4 w-4 accent-cat-orange"
                      />
                      {option.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <FeedbackAlert feedback={jobFeedback} />

            <button
              type="submit"
              disabled={isSavingJobPreferences}
              className={primaryButtonClass}
            >
              {isSavingJobPreferences ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSavingJobPreferences
                ? "Saving..."
                : "Save Job Preferences"}
            </button>
          </form>
        </section>
      )}

      {activeTab === "notifications" && (
        <section
          role="tabpanel"
          id="settings-panel-notifications"
          aria-labelledby="settings-tab-notifications"
          className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cat-sage/70 text-cat-brown">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-cat-text">
                Notification Preferences
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Choose which reminders you want to keep track of.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveNotifications}
            className="mt-5 space-y-5"
            noValidate
          >
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-cat-cream/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-cat-brown" />
              <p>
                These preferences are saved to your workspace. Email and push
                notification delivery are not connected yet, so no messages will
                be sent from Meowmentum.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {reminderControls.map((control) => (
                <label
                  key={control.key}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                    control.checked
                      ? "border-cat-orange/60 bg-cat-peach/40"
                      : "border-border bg-cat-cream/50 hover:bg-cat-cream"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={control.checked}
                    onChange={(event) => control.onChange(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-cat-orange"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-cat-text">
                      {control.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {control.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            <FeedbackAlert feedback={notificationFeedback} />

            <button
              type="submit"
              disabled={isSavingNotifications}
              className={primaryButtonClass}
            >
              {isSavingNotifications ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSavingNotifications
                ? "Saving..."
                : "Save Notification Preferences"}
            </button>
          </form>
        </section>
      )}

      {activeTab === "default-document" && (
        <section
          role="tabpanel"
          id="settings-panel-default-document"
          aria-labelledby="settings-tab-default-document"
          className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cat-pink/60 text-cat-brown">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-cat-text">
                Default Document
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Pick the CV/Resume you want selected by default from your
                Document Library.
              </p>
            </div>
          </div>

          {cvDocuments.length === 0 ? (
            <div className="mt-5 rounded-xl border border-border bg-cat-cream/60 p-6 text-center">
              <CatMascotLogo className="mx-auto h-12 w-12" />
              <h3 className="mt-2 font-display text-base font-bold text-cat-text">
                Nothing here yet
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
                Every great journey starts somewhere! Upload a CV/Resume in
                your Document Library first, then return here to choose your
                default.
              </p>
              <Link
                href="/documents"
                className={cn(secondaryButtonClass, "mt-4")}
              >
                <FileText className="h-4 w-4" />
                Open Document Library
              </Link>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="settings-default-cv" className={labelClass}>
                  Default CV
                </label>
                <select
                  id="settings-default-cv"
                  value={selectedDefaultCvId}
                  onChange={(event) =>
                    setSelectedDefaultCvId(event.target.value)
                  }
                  disabled={isSavingDefaultCv}
                  className={inputClass}
                >
                  <option value="">No default CV</option>
                  {cvDocuments.map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.title}
                      {document.is_default_cv ? " (Current default)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-xs text-muted-foreground">
                {currentDefaultCv
                  ? `Current default: ${currentDefaultCv.title}`
                  : "You do not have a default CV selected."}
              </p>

              <FeedbackAlert feedback={defaultCvFeedback} />

              <button
                type="button"
                onClick={() => void handleSaveDefaultCv()}
                disabled={isSavingDefaultCv || !defaultCvDirty}
                className={primaryButtonClass}
              >
                {isSavingDefaultCv ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Star className="h-4 w-4" />
                )}
                {isSavingDefaultCv ? "Saving..." : "Save Default CV"}
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === "account" && (
        <section
          role="tabpanel"
          id="settings-panel-account"
          aria-labelledby="settings-tab-account"
          className="space-y-6"
        >
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cat-peach/70 text-cat-brown">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-cat-text">
                  Account & Security
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Review your signed-in account and manage your session.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="settings-account-email" className={labelClass}>
                  Authenticated Email
                </label>
                <input
                  id="settings-account-email"
                  type="email"
                  value={user.email ?? "No email available"}
                  readOnly
                  disabled
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-border bg-cat-cream/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-cat-text">
                    Sign out of this device
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    End your current session and return to the sign-in page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={isSigningOut}
                  className={cn(
                    "inline-flex items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-cat-pink/45 px-4 py-2 text-sm font-semibold text-cat-text transition-colors hover:bg-cat-pink/70 disabled:cursor-not-allowed disabled:opacity-60"
                  )}
                >
                  {isSigningOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  {isSigningOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>

              <FeedbackAlert feedback={signOutFeedback} />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cat-yellow/70 text-cat-brown">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-cat-text">
                  Change Password
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Update the password for your authenticated account.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleUpdatePassword}
              className="mt-5 space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="settings-new-password" className={labelClass}>
                    New Password
                  </label>
                  <input
                    id="settings-new-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="At least 6 characters"
                    disabled={isUpdatingPassword}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-confirm-password"
                    className={labelClass}
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="settings-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Re-enter your new password"
                    disabled={isUpdatingPassword}
                    className={inputClass}
                  />
                </div>
              </div>

              <FeedbackAlert feedback={passwordFeedback} />

              <button
                type="submit"
                disabled={isUpdatingPassword}
                className={primaryButtonClass}
              >
                {isUpdatingPassword ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                {isUpdatingPassword ? "Updating..." : "Update Password"}
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
