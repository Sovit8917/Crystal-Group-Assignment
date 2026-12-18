import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/modules/auth/session";

const NAV = [
  { href: "/manager", label: "Home", icon: "dashboard" },
  { href: "/manager/ai", label: "AI Intelligence", icon: "sparkles" },
  { href: "/manager/employees", label: "Directory", icon: "users" },
  { href: "/manager/reviews", label: "Reviews", icon: "review" },
  { href: "/manager/attendance", label: "Attendance", icon: "clock" },
  { href: "/manager/leave", label: "Leave", icon: "calendar" },
];

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const { me } = await requireRole("manager");
  return (
    <AppShell me={me} nav={NAV}>
      {children}
    </AppShell>
  );
}
