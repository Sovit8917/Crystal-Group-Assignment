"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/modules/auth/session";

export async function markAllRead(): Promise<void> {
  const { db, me } = await requireSession({ allowPasswordChange: true });
  const { error } = await db.from("notifications").update({ read: true }).eq("user_id", me.id).eq("read", false);
  if (error) throw new Error("Could not update notifications.");
  revalidatePath("/", "layout");
}

export async function markNotificationRead(id: string): Promise<void> {
  const { db, me } = await requireSession({ allowPasswordChange: true });
  await db.from("notifications").update({ read: true }).eq("id", id).eq("user_id", me.id);
  revalidatePath("/", "layout");
}
