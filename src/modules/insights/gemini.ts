import "server-only";
import type { z } from "zod";
import { geminiEnv } from "@/core/config/env";
import { geminiResponseSchema, insightSchema, type Insight } from "./schema";

export class AiUnavailableError extends Error {}
export class AiQuotaError extends Error {}
export class AiConfigError extends Error {}

const FREE_TIER_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
];

function modelCandidates(preferred: string): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const m of [preferred, ...FREE_TIER_MODELS]) {
    const clean = m.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      ordered.push(clean);
    }
  }
  return ordered;
}

export async function generateStructuredJson<T>(args: {
  system: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
  temperature?: number;
}): Promise<{ data: T; model: string }> {
  const { apiKey, model } = geminiEnv();
  if (!apiKey) {
    throw new AiConfigError("AI insights are not configured. Set GEMINI_API_KEY.");
  }

  const candidates = modelCandidates(model);
  let sawQuota = false;
  let lastError = "AI is unavailable right now. Try again shortly.";

  for (const candidate of candidates) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: args.system }] },
          contents: [{ role: "user", parts: [{ text: args.prompt }] }],
          generationConfig: {
            temperature: args.temperature ?? 0.25,
            responseMimeType: "application/json",
            responseSchema: args.responseSchema,
          },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    ).catch(() => null);

    if (!res) {
      lastError = "Network error reaching Gemini API. Check connectivity and try again.";
      continue;
    }

    if (res.status === 429) {
      sawQuota = true;
      lastError = "Gemini free-tier quota limit reached. Please wait a minute and try again.";
      continue;
    }

    if (res.status === 404 || res.status === 503) {
      lastError = `Model ${candidate} is temporarily unavailable.`;
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      throw new AiConfigError("Gemini API key was rejected. Verify GEMINI_API_KEY in your environment.");
    }

    if (!res.ok) {
      lastError = "AI service returned an error. Try again shortly.";
      continue;
    }

    const body = await res.json().catch(() => null);
    const text: string | undefined = body?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("");
    if (!text) {
      lastError = "AI returned an empty answer. Try again.";
      continue;
    }

    try {
      const parsed = args.zodSchema.parse(JSON.parse(text));
      return { data: parsed, model: candidate };
    } catch {
      lastError = "AI returned an unreadable answer. Try again.";
    }
  }

  if (sawQuota) throw new AiQuotaError(lastError);
  throw new AiUnavailableError(lastError);
}

export async function generateInsight(system: string, prompt: string): Promise<Insight> {
  const { data } = await generateStructuredJson({
    system,
    prompt,
    responseSchema: geminiResponseSchema,
    zodSchema: insightSchema,
    temperature: 0.3,
  });
  return data;
}
