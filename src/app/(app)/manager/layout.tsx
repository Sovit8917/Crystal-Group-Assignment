import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/modules/auth/session";

const NAV = [
  { href: "/manager", label: "Dashboard", icon: "dashboard" },
  { href: "/manager/employees", label: "Employees", icon: "users" },
  { href: "/manager/reviews", label: "Reviews", icon: "review" },
  { href: "/manager/goals", label: "Goals", icon: "goal" },
  { href: "/manager/analytics", label: "Analytics", icon: "chart" },
];

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const { me } = await requireRole("manager");
  return (
    <AppShell me={me} nav={NAV}>
      {children}
    </AppShell>
  );
}
