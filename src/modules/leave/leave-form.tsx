"use client";
import { useState } from "react";
import { ActionForm, SelectField, SubmitButton, TextAreaField } from "@/components/ui/form";
import { WEEKDAYS } from "@/core/utils/format";
import { countWorkingDays, type OfficePolicy } from "@/modules/attendance/rules";
import { applyLeave } from "./actions";
import type { LeaveBalance } from "./queries";

export function ApplyLeaveForm({
  today,
  policy,
  balances,
}: {
  today: string;
  policy: OfficePolicy;
  balances: LeaveBalance[];
}) {
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  const validRange = startDate && endDate && endDate >= startDate;
  const workingDays = validRange ? countWorkingDays(startDate, endDate, policy) : 0;
  const holidayNames = policy.weekly_holidays.map((d) => WEEKDAYS[d]).join(", ") || "None";

  const options = balances.map((b) => ({
    value: b.type,
    label: b.available === null ? `${b.label} (Unpaid)` : `${b.label} (${b.available} available)`,
  }));

  return (
    <ActionForm action={applyLeave}>
      <SelectField name="leave_type" label="Leave type" required options={options} defaultValue="casual" />

      <div className="grid-2">
        <div className="field">
          <label htmlFor="f-start_date">
            From date <span aria-hidden className="req">*</span>
          </label>
          <input
            id="f-start_date"
            name="start_date"
            type="date"
            required
            value={startDate}
            onChange={(e) => {
              const v = e.target.value;
              setStartDate(v);
              if (endDate < v) setEndDate(v);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="f-end_date">
            To date <span aria-hidden className="req">*</span>
          </label>
          <input
            id="f-end_date"
            name="end_date"
            type="date"
            required
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      <div className="leave-duration-pill">
        <span>
          Duration: <b>{workingDays} working day{workingDays === 1 ? "" : "s"}</b>
        </span>
        <small>Excludes weekly off ({holidayNames})</small>
      </div>

      <TextAreaField
        name="reason"
        label="Reason"
        required
        rows={3}
        minLength={5}
        maxLength={1000}
        hint="Briefly explain your leave request (5–1000 characters)."
      />

      <div>
        <SubmitButton pending="Submitting request…">Apply for leave</SubmitButton>
      </div>
    </ActionForm>
  );
}
