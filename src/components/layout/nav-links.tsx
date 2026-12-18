"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icons";

export function NavLinks({
  items,
  onNavigate,
}: {
  items: { href: string; label: string; icon: string }[];
  onNavigate?: () => void;
}) {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {items.map((i) => {
        const root = i.href === "/manager" || i.href === "/employee";
        const active = root ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={active ? "active" : ""}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
          >
            <Icon name={i.icon} className="nav-icon" />
            <span>{i.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
