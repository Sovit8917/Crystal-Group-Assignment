import type { ReactNode } from "react";
import Link from "next/link";
import type { Profile } from "@/core/db/types";
import { logout } from "@/modules/auth/actions";
import { Icon } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/primitives";
import { SubmitButton } from "@/components/ui/form";
import { NavLinks } from "./nav-links";
import { MobileNav } from "./mobile-nav";
import { AiPet } from "./ai-pet";
import { NotificationBell } from "./notification-bell";

export function AppShell({ me, nav, children }: { me: Profile; nav: { href: string; label: string; icon: string }[]; children: ReactNode }) {
  const homeHref = me.role === "manager" ? "/manager" : "/employee";
  const roleLabel = me.designation ?? (me.role === "manager" ? "Manager" : "Employee");
  const workspaceLabel = me.role === "manager" ? "Manager workspace" : "Employee workspace";

  return (
    <div className="shell">
      <a href="#content" className="skip">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link href={homeHref} className="brand brand-stack">
          <img src="/crystal-logo-black-1.CW5iOGs0.png" alt="Crystal" className="brand-logo" />
          <small>Crystal People · Performance platform</small>
        </Link>
        <NavLinks items={nav} />
        <div className="sidebar-foot">
          <span className="workspace-chip">{workspaceLabel}</span>
        </div>
      </aside>
      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <MobileNav
              homeHref={homeHref}
              fullName={me.full_name}
              roleLabel={roleLabel}
              workspaceLabel={workspaceLabel}
              nav={nav}
            />
            <Link href={homeHref} className="brand topbar-brand">
              <img src="/crystal-logo-black-1.CW5iOGs0.png" alt="Crystal People" className="brand-logo brand-logo-sm" />
            </Link>
          </div>
          <div className="topbar-right">
            <NotificationBell />
            <div className="user">
              <Avatar name={me.full_name} />
              <span>
                <b>{me.full_name}</b>
                <small>{roleLabel}</small>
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
      <AiPet role={me.role} />
    </div>
  );
}
