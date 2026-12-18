import type { Metadata } from "next";
import { Card, PageHeader, StatCard } from "@/components/ui/primitives";
import { today } from "@/core/utils/format";
import { goalStats } from "@/modules/analytics/compute";
import { requireRole } from "@/modules/auth/session";
import { GoalList } from "@/modules/goals/goal-list";
import { goalsFor } from "@/modules/goals/queries";

export const metadata: Metadata = { title: "My goals" };

export default async function MyGoals() {
  const { db, me } = await requireRole("employee");
  const goals = await goalsFor(db, me.id);
  const gs = goalStats(goals, today());
  return (
    <div className="stack-lg">
      <PageHeader title="My goals" description="Update your progress as you go. Your manager sets new goals." />
      <div className="grid-4">
        <StatCard label="Total" value={gs.total} />
        <StatCard label="Completed" value={gs.done} />
        <StatCard label="In progress" value={gs.open} />
        <StatCard label="Overdue" value={gs.overdue} />
      </div>
      <Card>
        <GoalList goals={goals} />
      </Card>
    </div>
  );
}
