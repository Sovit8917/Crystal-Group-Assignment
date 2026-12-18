import { NextResponse } from "next/server";
import { getDb } from "@/core/db";

/** Signs out a deactivated user and sends them to the login page with an explanation. */
export async function GET(req: Request) {
  const db = await getDb();
  await db.auth.signOut();
  return NextResponse.redirect(new URL("/login?reason=deactivated", req.url));
}
