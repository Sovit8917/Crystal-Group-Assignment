import "server-only";
import { createHash } from "node:crypto";
import type { AiInsightRecord, Db, Role } from "@/core/db/types";
import {
  aiIntelligenceOutputSchema,
  type AiCapabilityId,
  type AiIntelligenceEnvelope,
  type AiSourceRef,
} from "./schema";

const ADVISORY_NOTICE =
  "AI assists human judgment using your authorized Crystal People records. It never determines employee ratings, pay, or employment outcomes.";

const DEFAULT_TTL_MS = 30 * 60 * 1000;

type MemEntry = {
  envelope: AiIntelligenceEnvelope;
  expiresAt: number;
};

const memCache = new Map<string, MemEntry>();
const memHistory = new Map<string, AiInsightHistoryItem[]>();

export type AiInsightHistoryItem = {
  id: string;
  capability: AiCapabilityId;
  subjectEmployeeId: string | null;
  subjectName: string | null;
  model: string;
  confidence: "high" | "medium" | "low";
  sources: AiSourceRef[];
  createdAt: string;
  output: AiIntelligenceEnvelope;
};

export function makeCacheKey(parts: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
}

export async function getCachedInsight(
  db: Db,
  actorId: string,
  cacheKey: string,
): Promise<AiIntelligenceEnvelope | null> {
  const memKey = `${actorId}:${cacheKey}`;
  const mem = memCache.get(memKey);
  if (mem && mem.expiresAt > Date.now()) {
    return { ...mem.envelope, cached: true };
  }

  try {
    const nowIso = new Date().toISOString();
    const { data, error } = await db
      .from("ai_insights")
      .select("*")
      .eq("actor_id", actorId)
      .eq("cache_key", cacheKey)
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as AiInsightRecord;
    const parsed = aiIntelligenceOutputSchema.safeParse(row.output);
    if (!parsed.success) return null;

    const envelope: AiIntelligenceEnvelope = {
      ...parsed.data,
      capability: row.capability as AiCapabilityId,
      model: row.model,
      cached: true,
      generatedAt: row.created_at,
      sources: Array.isArray(row.sources) ? row.sources : [],
      advisoryNotice: ADVISORY_NOTICE,
      subjectEmployeeId: row.subject_employee_id,
      subjectName:
        typeof row.input_summary?.subjectName === "string" ? row.input_summary.subjectName : null,
    };
    memCache.set(memKey, { envelope, expiresAt: Date.parse(row.expires_at) });
    return envelope;
  } catch {
    return null;
  }
}

export async function saveInsightResult(args: {
  db: Db;
  actorId: string;
  role: Role;
  capability: AiCapabilityId;
  subjectEmployeeId: string | null;
  subjectName: string | null;
  cacheKey: string;
  inputSummary: Record<string, unknown>;
  output: AiIntelligenceEnvelope;
  ttlMs?: number;
}): Promise<void> {
  const ttlMs = args.ttlMs ?? DEFAULT_TTL_MS;
  const expiresAt = Date.now() + ttlMs;
  const memKey = `${args.actorId}:${args.cacheKey}`;
  memCache.set(memKey, { envelope: args.output, expiresAt });

  const localItem: AiInsightHistoryItem = {
    id: crypto.randomUUID(),
    capability: args.capability,
    subjectEmployeeId: args.subjectEmployeeId,
    subjectName: args.subjectName,
    model: args.output.model,
    confidence: args.output.confidence,
    sources: args.output.sources,
    createdAt: args.output.generatedAt,
    output: args.output,
  };
  const existingMem = memHistory.get(args.actorId) ?? [];
  memHistory.set(args.actorId, [localItem, ...existingMem].slice(0, 25));

  try {
    await args.db.from("ai_insights").insert({
      actor_id: args.actorId,
      role: args.role,
      capability: args.capability,
      subject_employee_id: args.subjectEmployeeId,
      cache_key: args.cacheKey,
      input_summary: { ...args.inputSummary, subjectName: args.subjectName },
      output: args.output,
      model: args.output.model,
      confidence: args.output.confidence,
      sources: args.output.sources,
      expires_at: new Date(expiresAt).toISOString(),
    });
  } catch {
    // Graceful fallback if migration 006 has not been applied yet.
  }
}

export async function listInsightHistory(db: Db, actorId: string, limit = 15): Promise<AiInsightHistoryItem[]> {
  try {
    const { data, error } = await db
      .from("ai_insights")
      .select("*")
      .eq("actor_id", actorId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (!error && data) {
      return (data as AiInsightRecord[])
        .map((row) => {
          const parsed = aiIntelligenceOutputSchema.safeParse(row.output);
          if (!parsed.success) return null;
          const subjectName =
            typeof row.input_summary?.subjectName === "string" ? row.input_summary.subjectName : null;
          const envelope: AiIntelligenceEnvelope = {
            ...parsed.data,
            capability: row.capability as AiCapabilityId,
            model: row.model,
            cached: false,
            generatedAt: row.created_at,
            sources: Array.isArray(row.sources) ? row.sources : [],
            advisoryNotice: ADVISORY_NOTICE,
            subjectEmployeeId: row.subject_employee_id,
            subjectName,
          };
          return {
            id: row.id,
            capability: row.capability as AiCapabilityId,
            subjectEmployeeId: row.subject_employee_id,
            subjectName,
            model: row.model,
            confidence: row.confidence,
            sources: envelope.sources,
            createdAt: row.created_at,
            output: envelope,
          } satisfies AiInsightHistoryItem;
        })
        .filter((x): x is AiInsightHistoryItem => x !== null);
    }
  } catch {
    // Fall back to in-memory history.
  }
  return (memHistory.get(actorId) ?? []).slice(0, limit);
}

export async function deleteInsightHistoryItem(db: Db, actorId: string, id: string): Promise<void> {
  const existing = memHistory.get(actorId) ?? [];
  memHistory.set(
    argsActor(actorId),
    existing.filter((item) => item.id !== id),
  );
  try {
    await db.from("ai_insights").delete().eq("id", id).eq("actor_id", actorId);
  } catch {
    // Ignore if table not present yet.
  }
}

function argsActor(id: string) {
  return id;
}

export { ADVISORY_NOTICE };
