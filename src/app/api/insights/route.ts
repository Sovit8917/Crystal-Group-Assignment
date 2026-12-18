import { NextResponse } from "next/server";
import { getApiSession } from "@/modules/auth/session";
import { AiUnavailableError } from "@/modules/insights/gemini";
import { allow } from "@/modules/insights/rate-limit";
import { insightRequestSchema } from "@/modules/insights/schema";
import { buildInsight, NoDataError } from "@/modules/insights/service";

export async function POST(req: Request) {
  const session = await getApiSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { db, me } = session;

  const parsed = insightRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const body = parsed.data;

  // Role rules: employees may only analyse themselves.
  if (me.role === "employee" && (body.kind !== "employee" || (body.employeeId && body.employeeId !== me.id))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  if (!allow(me.id)) return NextResponse.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 });

  try {
    const insight = await buildInsight({ db, me, req: body });
    return NextResponse.json({ insight });
  } catch (e) {
    if (e instanceof NoDataError) return NextResponse.json({ error: e.message }, { status: 400 });
    if (e instanceof AiUnavailableError) return NextResponse.json({ error: e.message }, { status: 502 });
    return NextResponse.json({ error: "Could not generate insights." }, { status: 500 });
  }
}
