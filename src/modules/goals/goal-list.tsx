import type { Goal } from "@/core/db/types";
import { dateLabel, today } from "@/core/utils/format";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { DeleteGoalForm, ProgressForm } from "./goal-forms";

export function goalTone(g: Goal) {
  return g.progress >= 100 ? ("good" as const) : g.due < today() ? ("low" as const) : ("info" as const);
}
export const goalLabel = (g: Goal) => (g.progress >= 100 ? "Completed" : g.due < today() ? "Overdue" : "In progress");

export function GoalList({ goals, canDelete = false }: { goals: Goal[]; canDelete?: boolean }) {
  if (!goals.length) return <EmptyState title="No goals yet">Goals set by a manager appear here, and progress can be updated at any time.</EmptyState>;
  return (
    <ul className="goal-list">
      {goals.map((g) => (
        <li key={g.id}>
          <div className="goal-main">
            <div>
              <b>{g.title}</b>
              <p className="muted small">Due {dateLabel(g.due)}</p>
            </div>
            <Badge tone={goalTone(g)}>{goalLabel(g)}</Badge>
          </div>
          <div className="meter" role="progressbar" aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.title} progress`}>
            <i style={{ width: `${g.progress}%` }} />
          </div>
          <div className="goal-actions">
            <ProgressForm key={`${g.id}-${g.progress}`} id={g.id} progress={g.progress} />
            {canDelete && <DeleteGoalForm id={g.id} title={g.title} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
