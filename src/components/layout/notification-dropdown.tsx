"use client";
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { markNotificationRead } from "@/modules/notifications/actions";

export function NotificationItemLink({
  id,
  href,
  read,
  children,
}: {
  id: string;
  href: string;
  read: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="bell-item-link"
      onClick={() => {
        if (!read) void markNotificationRead(id);
      }}
    >
      {children}
    </Link>
  );
}

export function NotificationDropdown({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) {
        ref.current.open = false;
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details
      ref={ref}
      className="bell"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) {
          if (ref.current) ref.current.open = false;
        }
      }}
    >
      {children}
    </details>
  );
}
