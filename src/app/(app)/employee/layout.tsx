import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/modules/auth/session";

const NAV = [
  { href: "/employee", label: "Home", icon: "dashboard" },
  { href: "/employee/ai", label: "AI Intelligence", icon: "sparkles" },
  { href: "/employee/attendance", label: "Attendance", icon: "clock" },
  { href: "/employee/leave", label: "Leave", icon: "calendar" },
  { href: "/employee/reviews", label: "My feedback", icon: "review" },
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
