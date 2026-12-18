"use client";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { addGoal, deleteGoal, setProgress } from "./actions";

export function AddGoalForm({ employeeId }: { employeeId: string }) {
  return (
    <ActionForm action={addGoal}>
      <input type="hidden" name="employee_id" value={employeeId} />
      <TextField name="title" label="Goal" required minLength={3} maxLength={200} placeholder="e.g. Reduce support backlog by 30%" />
      <TextField name="due" label="Due date" type="date" required />
      <SubmitButton pending="Adding…">Add goal</SubmitButton>
    </ActionForm>
  );
}

export function ProgressForm({ id, progress }: { id: string; progress: number }) {
  return (
    <ActionForm action={setProgress} className="inline-form" banner={false}>
      <input type="hidden" name="id" value={id} />
      <TextField name="progress" label="Progress %" type="number" min={0} max={100} step={1} defaultValue={progress} required />
      <SubmitButton variant="secondary" pending="Saving…">
        Update
      </SubmitButton>
    </ActionForm>
  );
}

export function DeleteGoalForm({ id, title }: { id: string; title: string }) {
  return (
    <form
      action={deleteGoal}
      onSubmit={(e) => {
        if (!window.confirm(`Delete the goal "${title}"?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="ghost" pending="Deleting…">
        Delete
      </SubmitButton>
    </form>
  );
}
