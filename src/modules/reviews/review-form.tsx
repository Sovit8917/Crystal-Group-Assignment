"use client";
import { useRef } from "react";
import { ActionForm, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { InsightView, useInsight } from "@/modules/insights/insight-panel";
import { saveReview } from "./actions";

const SCORES = [
  { value: "1", label: "1 – Poor" },
  { value: "2", label: "2 – Below expectations" },
  { value: "3", label: "3 – Meets expectations" },
  { value: "4", label: "4 – Exceeds expectations" },
  { value: "5", label: "5 – Outstanding" },
];

export function ReviewForm({ employeeId, defaultMonth }: { employeeId: string; defaultMonth: string }) {
  const status = useRef<HTMLInputElement>(null);
  const ai = useInsight();

  function check(form: HTMLFormElement | null) {
    if (!form) return;
    const f = new FormData(form);
    const draft = {
      month: String(f.get("month") ?? ""),
      quality: String(f.get("quality") ?? ""),
      attendance: String(f.get("attendance") ?? ""),
      teamwork: String(f.get("teamwork") ?? ""),
      comment: String(f.get("comment") ?? ""),
    };
    if (!draft.quality || !draft.attendance || !draft.teamwork || draft.comment.trim().length < 20) {
      ai.fail("Score all three areas and write at least 20 characters before checking.");
      return;
    }
    ai.ask({ kind: "draft", employeeId, draft });
  }

  return (
    <>
      <ActionForm action={saveReview}>
        <input type="hidden" name="employee_id" value={employeeId} />
        <input type="hidden" name="status" defaultValue="draft" ref={status} />
        <TextField name="month" label="Review month" type="month" required defaultValue={defaultMonth} max={defaultMonth} hint="Saving the same month again replaces that review (earlier versions are kept in history)." />
        <div className="grid-3">
          <SelectField name="quality" label="Output quality" required placeholder="Score" options={SCORES} />
          <SelectField name="attendance" label="Attendance" required placeholder="Score" options={SCORES} />
          <SelectField name="teamwork" label="Teamwork" required placeholder="Score" options={SCORES} />
        </div>
        <TextAreaField name="comment" label="Comment" required rows={6} minLength={20} maxLength={2000} hint="Be specific: describe observable work and outcomes, not personality." />
        <div className="row">
          <SubmitButton pending="Publishing…" onClick={() => status.current && (status.current.value = "published")}>
            Publish review
          </SubmitButton>
          <SubmitButton variant="secondary" pending="Saving…" onClick={() => status.current && (status.current.value = "draft")}>
            Save draft
          </SubmitButton>
          <button type="button" className="btn btn-ghost" disabled={ai.busy} onClick={(e) => check(e.currentTarget.form)}>
            {ai.busy ? "Checking…" : "Check feedback with AI"}
          </button>
        </div>
      </ActionForm>
      {ai.error && <p className="alert alert-error" role="alert">{ai.error}</p>}
      {ai.insight && (
        <InsightView insight={ai.insight} labels={{ strengths: "What works", risks: "Issues found", actions: "Suggested fixes" }} />
      )}
    </>
  );
}
