import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiSession } from "@/modules/auth/session";
import { deleteInsightHistoryItem, listInsightHistory } from "@/modules/insights/cache";
import { AiConfigError, AiQuotaError, AiUnavailableError } from "@/modules/insights/gemini";
import { checkRateLimit } from "@/modules/insights/rate-limit";
import { aiIntelligenceRequestSchema, insightRequestSchema } from "@/modules/insights/schema";
import { buildInsight, ForbiddenError, NoDataError, runAiCapability } from "@/modules/insights/service";

export async function GET(req: Request) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { db, me } = session;

  const url = new URL(req.url);
  const limitParam = Number(url.searchParams.get("limit") ?? "15");
  const limit = Number.isFinite(limitParam) ? Math.min(30, Math.max(1, limitParam)) : 15;

  const history = await listInsightHistory(db, me.id, limit);
  return NextResponse.json({ history });
}

export async function DELETE(req: Request) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { db, me } = session;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid history item id." }, { status: 400 });
  }

  await deleteInsightHistoryItem(db, me.id, parsedId.data);
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { db, me } = session;

  const raw = await req.json().catch(() => null);
  if (!raw || typeof raw !== "object") {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const rate = checkRateLimit(me.id);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many AI requests. Wait ${rate.resetInSeconds}s and try again.` },
      { status: 429, headers: { "Retry-After": String(rate.resetInSeconds) } },
    );
  }

  // New 12-capability AI Intelligence endpoint
  if ("capability" in raw) {
    const parsed = aiIntelligenceRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid AI request." },
        { status: 400 },
      );
    }

    try {
      const result = await runAiCapability({ db, me, req: parsed.data });
      return NextResponse.json(
        { result },
        { headers: { "X-RateLimit-Remaining": String(rate.remaining) } },
      );
    } catch (e) {
      if (e instanceof ForbiddenError) return NextResponse.json({ error: e.message }, { status: 403 });
      if (e instanceof NoDataError) return NextResponse.json({ error: e.message }, { status: 400 });
      if (e instanceof AiQuotaError) return NextResponse.json({ error: e.message }, { status: 429 });
      if (e instanceof AiConfigError) return NextResponse.json({ error: e.message }, { status: 503 });
      if (e instanceof AiUnavailableError) return NextResponse.json({ error: e.message }, { status: 502 });
      return NextResponse.json({ error: "Could not generate AI intelligence." }, { status: 500 });
    }
  }

  // Legacy InsightPanel & ReviewForm endpoint
  const parsed = insightRequestSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const body = parsed.data;

  // Role rules: employees may only analyse themselves.
  if (me.role === "employee" && (body.kind !== "employee" || (body.employeeId && body.employeeId !== me.id))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  try {
    const insight = await buildInsight({ db, me, req: body });
    return NextResponse.json({ insight });
  } catch (e) {
    if (e instanceof NoDataError) return NextResponse.json({ error: e.message }, { status: 400 });
    if (e instanceof AiQuotaError) return NextResponse.json({ error: e.message }, { status: 429 });
    if (e instanceof AiConfigError) return NextResponse.json({ error: e.message }, { status: 503 });
    if (e instanceof AiUnavailableError) return NextResponse.json({ error: e.message }, { status: 502 });
    return NextResponse.json({ error: "Could not generate insights." }, { status: 500 });
  }
}
