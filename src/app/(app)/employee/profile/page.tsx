import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Card, PageHeader } from "@/components/ui/primitives";
import { dateLabel } from "@/core/utils/format";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { db, me } = await requireRole("employee");
  const { data: manager } = me.manager_id ? await db.from("profiles").select("full_name,email").eq("id", me.manager_id).maybeSingle() : { data: null };
  const rows: [string, string][] = [
    ["Full name", me.full_name],
    ["Work email", me.email ?? "–"],
    ["Designation", me.designation ?? "–"],
    ["Department", me.department ?? "–"],
    ["Joined", me.joined_on ? dateLabel(me.joined_on) : "–"],
    ["Manager", manager ? `${manager.full_name}${manager.email ? ` (${manager.email})` : ""}` : "–"],
  ];
  return (
    <div className="stack-lg narrow-page">
      <PageHeader title="Profile" description="Your details are managed by your manager. Contact them if something is wrong." />
      <Card>
        <div className="profile-head">
          <Avatar name={me.full_name} size={56} />
          <div>
            <h2>{me.full_name}</h2>
            <p className="muted">{me.designation ?? "Employee"}</p>
          </div>
        </div>
        <dl className="details">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Security" description="Use a strong password you don't use elsewhere.">
        <Link className="btn btn-secondary" href="/change-password">
          Change password
        </Link>
      </Card>
    </div>
  );
}
