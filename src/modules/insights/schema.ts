import { z } from "zod";

export const insightSchema = z.object({
  headline: z.string().max(300),
  summary: z.string().max(1500),
  strengths: z.array(z.string().max(500)).max(6),
  risks: z.array(z.string().max(500)).max(6),
  actions: z.array(z.string().max(500)).max(6),
  questions: z.array(z.string().max(400)).max(5).optional().default([]),
  rewrite: z.string().max(2500).optional(),
});
export type Insight = z.infer<typeof insightSchema>;

export const insightRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("employee"), employeeId: z.string().uuid().optional() }),
  z.object({ kind: z.literal("team") }),
  z.object({
    kind: z.literal("draft"),
    employeeId: z.string().uuid(),
    draft: z.object({
      month: z.string().max(7),
      quality: z.coerce.number().int().min(1).max(5),
      attendance: z.coerce.number().int().min(1).max(5),
      teamwork: z.coerce.number().int().min(1).max(5),
      comment: z.string().min(20).max(2000),
    }),
  }),
]);
export type InsightRequest = z.infer<typeof insightRequestSchema>;

/** Gemini responseSchema (OpenAPI subset) matching insightSchema. */
export const geminiResponseSchema = {
  type: "OBJECT",
  properties: {
    headline: { type: "STRING" },
    summary: { type: "STRING" },
    strengths: { type: "ARRAY", items: { type: "STRING" } },
    risks: { type: "ARRAY", items: { type: "STRING" } },
    actions: { type: "ARRAY", items: { type: "STRING" } },
    questions: { type: "ARRAY", items: { type: "STRING" } },
    rewrite: { type: "STRING" },
  },
  required: ["headline", "summary", "strengths", "risks", "actions"],
};
