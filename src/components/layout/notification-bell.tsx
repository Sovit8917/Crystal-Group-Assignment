import { dateTimeLabel } from "@/core/utils/format";
import type { AppNotification, Role } from "@/core/db/types";
import { requireSession } from "@/modules/auth/session";
import { markAllRead } from "@/modules/notifications/actions";
import { Icon } from "@/components/ui/icons";
import { SubmitButton } from "@/components/ui/form";
import { NotificationDropdown, NotificationItemLink } from "./notification-dropdown";

function notificationHref(message: string, role: Role): string {
  const m = message.toLowerCase();
  if (m.includes("leave")) return role === "manager" ? "/manager/leave" : "/employee/leave";
  if (m.includes("review") || m.includes("acknowledged") || m.includes("published")) {
    return role === "manager" ? "/manager/reviews" : "/employee/reviews";
  }
  if (m.includes("goal")) return role === "manager" ? "/manager/employees" : "/employee/goals";
  if (m.includes("attendance") || m.includes("clock") || m.includes("check-in")) {
    return role === "manager" ? "/manager/attendance" : "/employee/attendance";
  }
  return role === "manager" ? "/manager" : "/employee";
}

export async function NotificationBell() {
  const { db, me } = await requireSession({ allowPasswordChange: true });
  const { data, error } = await db
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(12);
  const items = (error ? [] : data) as AppNotification[];
  const unread = items.filter((n) => !n.read).length;

  return (
    <NotificationDropdown>
      <summary aria-label={`Notifications, ${unread} unread`}>
        <Icon name="bell" />
        {unread > 0 && <b className="bell-count">{unread}</b>}
      </summary>
      <div className="bell-panel">
        <div className="bell-head">
          <b>Notifications</b>
          {unread > 0 && (
            <form action={markAllRead}>
              <SubmitButton variant="ghost">Mark all read</SubmitButton>
            </form>
          )}
        </div>
        {error && <p className="muted small">Could not load notifications.</p>}
        {!error && items.length === 0 && <p className="muted small">You&apos;re all caught up.</p>}
        <ul>
          {items.map((n) => {
            const href = notificationHref(n.message, me.role);
            return (
              <li key={n.id} className={n.read ? "" : "unread"}>
                <NotificationItemLink id={n.id} href={href} read={n.read}>
                  <span>{n.message}</span>
                  <small>{dateTimeLabel(n.created_at)}</small>
                </NotificationItemLink>
              </li>
            );
          })}
        </ul>
      </div>
    </NotificationDropdown>
  );
}
