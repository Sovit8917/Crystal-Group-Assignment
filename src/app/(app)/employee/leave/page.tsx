import type { Metadata } from "next";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Card, PageHeader } from "@/components/ui/primitives";
import { todayLocal } from "@/core/utils/format";
import { getOfficeSettings } from "@/modules/attendance/queries";
import { requireRole } from "@/modules/auth/session";
import { ApplyLeaveForm } from "@/modules/leave/leave-form";
import { computeLeaveBalances, leavesForEmployee } from "@/modules/leave/queries";
import { LeaveBalanceGrid, LeaveHistoryTable } from "@/modules/leave/views";

export const metadata: Metadata = { title: "Leave" };

export default async function EmployeeLeavePage() {
  const { db, me } = await requireRole("employee");
  const todayStr = todayLocal();
  const year = todayStr.slice(0, 4);

  const [policy, leaves] = await Promise.all([
    getOfficeSettings(db, me.manager_id),
    leavesForEmployee(db, me.id),
  ]);

  const balances = computeLeaveBalances(leaves, policy, year);

  return (
    <div className="stack-lg">
      <RealtimeRefresh tables={["leave_requests", "office_settings"]} />
      <PageHeader
        title="Leave management"
        description={`Apply for leave and track your ${year} balances and request status (IST)`}
      />

      <LeaveBalanceGrid balances={balances} />

      <div className="grid-main">
        <Card title="Apply for leave" description="Working days are calculated automatically excluding weekly holidays.">
          <ApplyLeaveForm today={todayStr} policy={policy} balances={balances} />
        </Card>

        <Card title="Leave policy summary" description="Configured by your manager">
          <ul className="cycle">
            <li>
              <span className="muted">Casual Leave</span>
              <b>{policy.annual_casual_leave} days / yr</b>
            </li>
            <li>
              <span className="muted">Sick Leave</span>
              <b>{policy.annual_sick_leave} days / yr</b>
            </li>
            <li>
              <span className="muted">Earned Leave</span>
              <b>{policy.annual_earned_leave} days / yr</b>
            </li>
            <li>
              <span className="muted">Unpaid Leave</span>
              <b>As needed</b>
            </li>
          </ul>
        </Card>
      </div>

      <Card title="My leave requests" description="Track approval status and manager notes">
        <LeaveHistoryTable leaves={leaves} />
      </Card>
    </div>
  );
}
