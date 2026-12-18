"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createBrowserDb } from "@/core/db/supabase/client";

type TableName = "attendance_logs" | "leave_requests" | "office_settings";

/**
 * Subscribes to Supabase Realtime postgres_changes for the given tables
 * and refreshes the current Server Component route cleanly (debounced).
 */
export function RealtimeRefresh({ tables }: { tables: TableName[] }) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const key = tables.join(",");

  useEffect(() => {
    const db = createBrowserDb();
    if (!db) return;

    const triggerRefresh = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        router.refresh();
      }, 250);
    };

    const channel = db.channel(`crystal-rt-${key}`);
    for (const table of tables) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, triggerRefresh);
    }
    channel.subscribe();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      void db.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, router]);

  return null;
}
