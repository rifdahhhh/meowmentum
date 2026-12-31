import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  EMPLOYMENT_TYPES,
  JOB_SOURCES,
  WORK_MODELS,
  type EmploymentType,
  type JobSource,
  type WorkModel,
} from "@/types/application";
import type { ExtractedJobData } from "@/types/importer";

interface ExtractRequestBody {
  mode?: "url" | "text";
  url?: string;
  text?: string;
}

const BLOCKED_MARKERS = [
  "cf-turnstile",
  "g-recaptcha",
  "h-captcha",
  "verify you are human",
  "checking your browser",
  "enable javascript and cookies",
  "sign in to view",
  "log in to view",
  "authwall",
];

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower.endsWith(".local")
  ) {
    return true;
  }
  const ipv4 = lower.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!ipv4) return false;
  const a = Number(ipv4[1]);
  const b = Number(ipv4[2]);
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function inferSourceFromUrl(url: string): JobSource | null {
  const lower = url.toLowerCase();
  if (lower.includes("linkedin.com")) return "LinkedIn";
  if (lower.includes("jobstreet")) return "JobStreet";
  if (lower.includes("glints.com")) return "Glints";
  if (lower.includes("kalibrr.com")) return "Kalibrr";
  if (lower.includes("maganghub")) return "MagangHub";
  return null;
}

function pickEnum<T extends readonly string[]>(
  value: unknown,
  allowed: T
): T[number] | null {
  if (typeof value !== "string") return null;
  return (allowed as readonly string[]).includes(value)
    ? (value as T[number])
    : null;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((s) => s.trim())
    .filter(Boolean);
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  return null;
}

function toNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function fetchPublicJobText(targetUrl: string): Promise<
  | { ok: true; text: string; finalUrl: string }
  | { ok: false; message: string }
> {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return { ok: false, message: "Please enter a valid http:// or https:// URL." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, message: "Only http:// and https:// URLs are supported." };
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, message: "Private or local network URLs are not allowed." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return {
        ok: false,
        message:
          "This site blocks automated access or requires login (HTTP " +
          res.status +
          "). Please copy and paste the job description text instead.",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        message:
          "Could not retrieve the job page (HTTP " +
          res.status +
          "). Please paste the job description text instead.",
      };
    }

    const html = await res.text();
    const lowerHtml = html.toLowerCase();

    if (BLOCKED_MARKERS.some((marker) => lowerHtml.includes(marker))) {
      return {
        ok: false,
        message:
          "This page appears to require login, CAPTCHA verification, or anti-bot checks. Please copy and paste the job description text instead.",
      };
    }

    const plainText = htmlToPlainText(html);
    if (plainText.length < 150) {
      return {
        ok: false,
        message:
          "The page did not return enough readable job content (it may rely on client-side JavaScript rendering). Please paste the job description text instead.",
      };
    }

    return { ok: true, text: plainText, finalUrl: res.url || parsed.toString() };
  } catch {
    return {
      ok: false,
      message:
        "Unable to reach that URL or the request timed out. Please copy and paste the job description text instead.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase is not configured on the server." },
        { status: 500 }
      );
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in before importing a job." },
        { status: 401 }
      );
    }

    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey || geminiApiKey === "your-gemini-api-key") {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured in .env.local on the server.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json()) as ExtractRequestBody;
    const mode = body.mode === "url" ? "url" : "text";

    let rawText = "";
    let sourceUrl: string | null = null;

    if (mode === "url") {
      const targetUrl = (body.url ?? "").trim();
      if (!targetUrl) {
        return NextResponse.json(
          { error: "Please enter a job posting URL." },
          { status: 400 }
        );
      }
      const fetched = await fetchPublicJobText(targetUrl);
      if (!fetched.ok) {
        return NextResponse.json(
          { code: "URL_RETRIEVAL_BLOCKED", error: fetched.message },
          { status: 422 }
        );
      }
      rawText = fetched.text;
      sourceUrl = fetched.finalUrl;
    } else {
      rawText = (body.text ?? "").trim();
      if (rawText.length < 40) {
        return NextResponse.json(
          {
            error:
              "Please paste a longer job description (at least 40 characters).",
          },
          { status: 400 }
        );
      }
      const optionalUrl = (body.url ?? "").trim();
      if (optionalUrl) {
        sourceUrl = optionalUrl;
      }
    }

    const promptText = rawText.slice(0, 24000);
    const systemPrompt = [
      "You extract structured job posting information from raw text.",
      "Rules:",
      "1. Only extract facts explicitly present in the provided text.",
      "2. Never guess, infer missing numbers, or fabricate information. Return null for unknown scalar fields and [] for unknown lists.",
      `3. employment_type must be one of: ${EMPLOYMENT_TYPES.join(", ")}, or null.`,
      `4. work_model must be one of: ${WORK_MODELS.join(", ")}, or null.`,
      `5. source must be one of: ${JOB_SOURCES.join(", ")}, or null.`,
      "6. salary_min and salary_max must be integer numbers (no currency symbols or text), or null.",
    ].join("\n");

    const geminiModel =
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Job URL: ${sourceUrl ?? "Not provided"}\n\nJob Posting Text:\n${promptText}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                company: { type: "STRING", nullable: true },
                role: { type: "STRING", nullable: true },
                employment_type: { type: "STRING", nullable: true },
                work_model: { type: "STRING", nullable: true },
                location: { type: "STRING", nullable: true },
                source: { type: "STRING", nullable: true },
                salary_min: { type: "INTEGER", nullable: true },
                salary_max: { type: "INTEGER", nullable: true },
                salary_currency: { type: "STRING", nullable: true },
                summary: { type: "STRING", nullable: true },
                responsibilities: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                requirements: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                qualifications: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                skills: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
                benefits: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
              },
            },
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errBody = await geminiResponse.text();
      return NextResponse.json(
        {
          error: `Gemini API request failed (${geminiResponse.status}). ${errBody.slice(0, 200)}`,
        },
        { status: 502 }
      );
    }

    const geminiJson = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawJsonText =
      geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!rawJsonText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawJsonText) as Record<string, unknown>;

    const extracted: ExtractedJobData = {
      company: toNullableString(parsed.company),
      role: toNullableString(parsed.role),
      employment_type: pickEnum<typeof EMPLOYMENT_TYPES>(
        parsed.employment_type,
        EMPLOYMENT_TYPES
      ) as EmploymentType | null,
      work_model: pickEnum<typeof WORK_MODELS>(
        parsed.work_model,
        WORK_MODELS
      ) as WorkModel | null,
      location: toNullableString(parsed.location),
      source:
        (pickEnum<typeof JOB_SOURCES>(
          parsed.source,
          JOB_SOURCES
        ) as JobSource | null) ??
        (sourceUrl ? inferSourceFromUrl(sourceUrl) : null),
      job_url: sourceUrl,
      salary_min: toNullableNumber(parsed.salary_min),
      salary_max: toNullableNumber(parsed.salary_max),
      salary_currency: toNullableString(parsed.salary_currency),
      summary: toNullableString(parsed.summary),
      responsibilities: toStringArray(parsed.responsibilities),
      requirements: toStringArray(parsed.requirements),
      qualifications: toStringArray(parsed.qualifications),
      skills: toStringArray(parsed.skills),
      benefits: toStringArray(parsed.benefits),
      raw_description: rawText.slice(0, 50000),
    };

    return NextResponse.json({ data: extracted });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error during job extraction.",
      },
      { status: 500 }
    );
  }
}
