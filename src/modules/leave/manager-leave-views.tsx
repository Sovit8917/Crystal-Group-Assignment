"use client";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Avatar, Badge, EmptyState } from "@/components/ui/primitives";
import type { LeaveRequest, Profile } from "@/core/db/types";
import { dateLabel, dateTimeLabel } from "@/core/utils/format";
import { reviewLeave } from "./actions";
import { LEAVE_STATUS_TONE, LEAVE_TYPE_META } from "./schemas";

function LeaveReviewForm({ requestId }: { requestId: string }) {
  return (
    <ActionForm action={reviewLeave} className="leave-review-form">
      <input type="hidden" name="id" value={requestId} />
      <input
        type="text"
        name="reviewer_note"
        placeholder="Optional note for employee…"
        maxLength={500}
        aria-label="Reviewer note"
      />
      <div className="row small-gap">
        <SubmitButton name="decision" value="approved" variant="primary" pending="Approving…">
          Approve
        </SubmitButton>
        <SubmitButton name="decision" value="rejected" variant="danger" pending="Rejecting…">
          Reject
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PendingLeaveQueue({
  requests,
  teamById,
}: {
  requests: LeaveRequest[];
  teamById: Map<string, Profile>;
}) {
  if (!requests.length) {
    return <EmptyState title="No pending leave requests">All caught up! New requests from your team will appear here.</EmptyState>;
  }

  return (
    <div className="leave-queue">
      {requests.map((r) => {
        const emp = teamById.get(r.employee_id);
        const meta = LEAVE_TYPE_META[r.leave_type];
        return (
          <article className="leave-card" key={r.id}>
            <div className="leave-card-head">
              <div className="person">
                <Avatar name={emp?.full_name ?? "Employee"} />
                <span>
                  <b>{emp?.full_name ?? "Employee"}</b>
                  <small>{emp?.designation ?? emp?.department ?? ""}</small>
                </span>
              </div>
              <div className="row small-gap">
                <Badge tone={meta.tone}>{meta.label}</Badge>
                <Badge tone="normal">
                  {r.days_count} day{Number(r.days_count) === 1 ? "" : "s"}
                </Badge>
              </div>
            </div>

            <div className="leave-card-meta">
              <span>
                {r.start_date === r.end_date
                  ? dateLabel(r.start_date)
                  : `${dateLabel(r.start_date)} – ${dateLabel(r.end_date)}`}
              </span>
              <span className="muted small">Requested {dateTimeLabel(r.created_at)}</span>
            </div>

            <p className="comment">{r.reason}</p>
            <LeaveReviewForm requestId={r.id} />
          </article>
        );
      })}
    </div>
  );
}

export function TeamLeaveTable({
  requests,
  teamById,
}: {
  requests: LeaveRequest[];
  teamById: Map<string, Profile>;
}) {
  if (!requests.length) {
    return <EmptyState title="No matching leave records">Adjust your filters or check back later.</EmptyState>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Employee</th>
            <th>Type</th>
            <th>Dates</th>
            <th>Days</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((r) => {
            const emp = teamById.get(r.employee_id);
            const meta = LEAVE_TYPE_META[r.leave_type];
            return (
              <tr key={r.id}>
                <td>
                  <div className="person">
                    <Avatar name={emp?.full_name ?? "Employee"} size={30} />
                    <span>
                      <b>{emp?.full_name ?? "Employee"}</b>
                      <small>{emp?.department ?? ""}</small>
                    </span>
                  </div>
                </td>
                <td>
                  <Badge tone={meta.tone}>{meta.short}</Badge>
                </td>
                <td>
                  {r.start_date === r.end_date
                    ? dateLabel(r.start_date)
                    : `${dateLabel(r.start_date)} – ${dateLabel(r.end_date)}`}
                </td>
                <td>{r.days_count}</td>
                <td className="wrap">{r.reason}</td>
                <td>
                  <Badge tone={LEAVE_STATUS_TONE[r.status]}>{r.status}</Badge>
                </td>
                <td className="wrap">{r.reviewer_note || <span className="muted">–</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
