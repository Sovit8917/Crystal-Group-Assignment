import type { ReactNode } from "react";
import Link from "next/link";
import type { Profile } from "@/core/db/types";
import { logout } from "@/modules/auth/actions";
import { Icon } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/primitives";
import { SubmitButton } from "@/components/ui/form";
import { NavLinks } from "./nav-links";
import { NotificationBell } from "./notification-bell";

export function AppShell({ me, nav, children }: { me: Profile; nav: { href: string; label: string; icon: string }[]; children: ReactNode }) {
  return (
    <div className="shell">
      <a href="#content" className="skip">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link href={me.role === "manager" ? "/manager" : "/employee"} className="brand">
          <i aria-hidden />
          <span>
            Crystal People
            <small>Performance platform</small>
          </span>
        </Link>
        <NavLinks items={nav} />
        <div className="sidebar-foot">
          <span className="workspace-chip">{me.role === "manager" ? "Manager workspace" : "Employee workspace"}</span>
        </div>
      </aside>
      <div className="main-col">
        <header className="topbar">
          <div className="topbar-right">
            <NotificationBell />
            <div className="user">
              <Avatar name={me.full_name} />
              <span>
                <b>{me.full_name}</b>
                <small>{me.designation ?? (me.role === "manager" ? "Manager" : "Employee")}</small>
              </span>
              <form action={logout}>
                <SubmitButton variant="ghost" pending="Signing out…">
                  <Icon name="logout" size={16} />
                  <span className="hide-sm">Sign out</span>
                </SubmitButton>
              </form>
            </div>
          </div>
        </header>
        <main id="content">{children}</main>
      </div>
    </div>
  );
}
