import { dateTimeLabel } from "@/core/utils/format";
import type { AppNotification } from "@/core/db/types";
import { requireSession } from "@/modules/auth/session";
import { markAllRead } from "@/modules/notifications/actions";
import { Icon } from "@/components/ui/icons";
import { SubmitButton } from "@/components/ui/form";
import { NotificationDropdown } from "./notification-dropdown";

export async function NotificationBell() {
  const { db } = await requireSession({ allowPasswordChange: true });
  const { data, error } = await db.from("notifications").select("*").order("created_at", { ascending: false }).limit(12);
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
        {!error && items.length === 0 && <p className="muted small">You're all caught up.</p>}
        <ul>
          {items.map((n) => (
            <li key={n.id} className={n.read ? "" : "unread"}>
              <span>{n.message}</span>
              <small>{dateTimeLabel(n.created_at)}</small>
            </li>
          ))}
        </ul>
      </div>
    </NotificationDropdown>
  );
}
