import "server-only";
import { getAdminDb } from "@/core/db";

/** Best-effort audit trail for account events (review and goal events are written by database triggers). */
export async function recordAudit(actor: string, subject: string, action: string) {
  try {
    await getAdminDb().from("audit_logs").insert({ actor, subject, action });
  } catch {
    // Never block the user-facing action because the audit write failed.
  }
}

export async function notify(userId: string, message: string) {
  try {
    await getAdminDb().from("notifications").insert({ user_id: userId, message });
  } catch {
    // Notifications are non-critical.
  }
}
