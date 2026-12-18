import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/modules/auth/session";

const NAV = [
  { href: "/employee", label: "Overview", icon: "dashboard" },
  { href: "/employee/reviews", label: "My reviews", icon: "review" },
  { href: "/employee/goals", label: "My goals", icon: "goal" },
  { href: "/employee/profile", label: "Profile", icon: "user" },
];

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const { me } = await requireRole("employee");
  return (
    <AppShell me={me} nav={NAV}>
      {children}
    </AppShell>
  );
}
