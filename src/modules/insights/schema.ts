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

export const AI_CAPABILITY_IDS = [
  "performance_analyst",
  "monthly_comparison",
  "feedback_writer",
  "improvement_planner",
  "team_insights",
  "attendance_insights",
  "ask_crystal",
  "recognition_assistant",
  "review_summary",
  "goal_generator",
  "leave_pattern_insights",
  "manager_copilot",
] as const;

export type AiCapabilityId = (typeof AI_CAPABILITY_IDS)[number];

export const aiCapabilitySchema = z.enum(AI_CAPABILITY_IDS);

export const aiIntelligenceRequestSchema = z.object({
  capability: aiCapabilitySchema,
  employeeId: z.string().uuid().optional(),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM")
    .optional(),
  compareMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Compare month must be YYYY-MM")
    .optional(),
  question: z.string().trim().min(3).max(600).optional(),
  focus: z.string().trim().max(300).optional(),
  draftComment: z.string().trim().max(2000).optional(),
  forceRefresh: z.boolean().optional().default(false),
});
export type AiIntelligenceRequest = z.infer<typeof aiIntelligenceRequestSchema>;

export const aiSourceRefSchema = z.object({
  label: z.string().max(120),
  detail: z.string().max(240),
  count: z.number().int().min(0).optional(),
});
export type AiSourceRef = z.infer<typeof aiSourceRefSchema>;

export const aiRecommendationSchema = z.object({
  title: z.string().max(160),
  detail: z.string().max(500),
  priority: z.enum(["high", "medium", "low"]),
  timeframe: z.string().max(60).optional(),
});

export const aiMetricSchema = z.object({
  label: z.string().max(80),
  value: z.string().max(80),
  tone: z.enum(["good", "normal", "low"]).optional(),
});

export const aiSuggestedGoalSchema = z.object({
  title: z.string().max(180),
  rationale: z.string().max(360),
  targetDays: z.number().int().min(7).max(365),
});

export const aiIntelligenceOutputSchema = z.object({
  headline: z.string().max(320),
  summary: z.string().max(1800),
  confidence: z.enum(["high", "medium", "low"]),
  confidenceReason: z.string().max(400),
  limitations: z.array(z.string().max(360)).max(5),
  highlights: z.array(z.string().max(450)).max(6),
  risks: z.array(z.string().max(450)).max(6),
  recommendations: z.array(aiRecommendationSchema).max(6),
  nextSteps: z.array(z.string().max(400)).max(6),
  metrics: z.array(aiMetricSchema).max(6).optional().default([]),
  questions: z.array(z.string().max(360)).max(5).optional().default([]),
  draftText: z.string().max(2600).optional(),
  suggestedGoals: z.array(aiSuggestedGoalSchema).max(5).optional().default([]),
});
export type AiIntelligenceOutput = z.infer<typeof aiIntelligenceOutputSchema>;

export type AiIntelligenceEnvelope = AiIntelligenceOutput & {
  capability: AiCapabilityId;
  model: string;
  cached: boolean;
  generatedAt: string;
  sources: AiSourceRef[];
  advisoryNotice: string;
  subjectEmployeeId?: string | null;
  subjectName?: string | null;
};

export const geminiIntelligenceResponseSchema = {
  type: "OBJECT",
  properties: {
    headline: { type: "STRING" },
    summary: { type: "STRING" },
    confidence: { type: "STRING", enum: ["high", "medium", "low"] },
    confidenceReason: { type: "STRING" },
    limitations: { type: "ARRAY", items: { type: "STRING" } },
    highlights: { type: "ARRAY", items: { type: "STRING" } },
    risks: { type: "ARRAY", items: { type: "STRING" } },
    recommendations: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          detail: { type: "STRING" },
          priority: { type: "STRING", enum: ["high", "medium", "low"] },
          timeframe: { type: "STRING" },
        },
        required: ["title", "detail", "priority"],
      },
    },
    nextSteps: { type: "ARRAY", items: { type: "STRING" } },
    metrics: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          value: { type: "STRING" },
          tone: { type: "STRING", enum: ["good", "normal", "low"] },
        },
        required: ["label", "value"],
      },
    },
    questions: { type: "ARRAY", items: { type: "STRING" } },
    draftText: { type: "STRING" },
    suggestedGoals: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          rationale: { type: "STRING" },
          targetDays: { type: "INTEGER" },
        },
        required: ["title", "rationale", "targetDays"],
      },
    },
  },
  required: [
    "headline",
    "summary",
    "confidence",
    "confidenceReason",
    "limitations",
    "highlights",
    "risks",
    "recommendations",
    "nextSteps",
  ],
};
