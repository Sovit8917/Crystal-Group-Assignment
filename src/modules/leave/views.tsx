import type { LeaveRequest } from "@/core/db/types";
import { SubmitButton } from "@/components/ui/form";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { dateLabel, dateTimeLabel } from "@/core/utils/format";
import { cancelLeave } from "./actions";
import type { LeaveBalance } from "./queries";
import { LEAVE_STATUS_TONE, LEAVE_TYPE_META } from "./schemas";

export function LeaveBalanceGrid({ balances }: { balances: LeaveBalance[] }) {
  return (
    <div className="grid-4">
      {balances.map((b) => (
        <section className="card stat" key={b.type}>
          <p className="stat-label">{b.label}</p>
          <p className="stat-value">
            {b.available === null ? `${b.used} used` : `${b.available}`}
            {b.quota !== null && <span className="delta">of {b.quota}</span>}
          </p>
          {b.quota !== null && (
            <div className="meter" role="progressbar" aria-valuenow={b.quota ? Math.round((b.available! / b.quota) * 100) : 0} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${b.quota ? Math.min(100, (b.available! / b.quota) * 100) : 0}%` }} />
            </div>
          )}
          <p className="muted small">
            {b.used} used · {b.pending} pending
          </p>
        </section>
      ))}
    </div>
  );
}

export function LeaveHistoryTable({ leaves }: { leaves: LeaveRequest[] }) {
  if (!leaves.length) {
    return <EmptyState title="No leave requests yet">Your submitted leave applications will appear here.</EmptyState>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Dates</th>
            <th>Days</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Manager note</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {leaves.map((l) => {
            const meta = LEAVE_TYPE_META[l.leave_type];
            return (
              <tr key={l.id}>
                <td>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </td>
                <td>
                  {l.start_date === l.end_date
                    ? dateLabel(l.start_date)
                    : `${dateLabel(l.start_date)} – ${dateLabel(l.end_date)}`}
                </td>
                <td>{l.days_count}</td>
                <td className="wrap">{l.reason}</td>
                <td>
                  <Badge tone={LEAVE_STATUS_TONE[l.status]}>{l.status}</Badge>
                  {l.reviewed_at && <small>{dateTimeLabel(l.reviewed_at)}</small>}
                </td>
                <td className="wrap">{l.reviewer_note || <span className="muted">–</span>}</td>
                <td>
                  {l.status === "pending" ? (
                    <form action={cancelLeave}>
                      <input type="hidden" name="id" value={l.id} />
                      <SubmitButton variant="secondary" pending="Cancelling…">
                        Cancel
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="muted small">–</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
