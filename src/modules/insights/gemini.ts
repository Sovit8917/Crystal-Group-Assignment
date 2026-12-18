import "server-only";
import { geminiEnv } from "@/core/config/env";
import { geminiResponseSchema, insightSchema, type Insight } from "./schema";

export class AiUnavailableError extends Error {}

export async function generateInsight(system: string, prompt: string): Promise<Insight> {
  const { apiKey, model } = geminiEnv();
  if (!apiKey) throw new AiUnavailableError("AI insights are not configured. Set GEMINI_API_KEY.");

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, responseMimeType: "application/json", responseSchema: geminiResponseSchema },
    }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);

  if (!res?.ok) throw new AiUnavailableError("AI is unavailable right now. Try again shortly.");
  const body = await res.json().catch(() => null);
  const text: string | undefined = body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new AiUnavailableError("AI returned an empty answer. Try again.");

  try {
    return insightSchema.parse(JSON.parse(text));
  } catch {
    throw new AiUnavailableError("AI returned an unreadable answer. Try again.");
  }
}
