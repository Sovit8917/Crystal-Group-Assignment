"use client";
import { useState } from "react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { WEEKDAYS, formatTime24to12 } from "@/core/utils/format";
import { saveOfficeSettings } from "./actions";
import { lateCutoffLabel, shiftEndLabel, type OfficePolicy } from "./rules";

const PRESETS = [
  { label: "9:00 AM", value: "09:00" },
  { label: "9:30 AM", value: "09:30" },
  { label: "10:00 AM", value: "10:00" },
  { label: "10:30 AM", value: "10:30" },
];

export function OfficeSettingsForm({ policy }: { policy: OfficePolicy }) {
  const [startTime, setStartTime] = useState(policy.start_time);
  const [workingHours, setWorkingHours] = useState(String(policy.working_hours));
  const [graceMinutes, setGraceMinutes] = useState(String(policy.grace_minutes));
  const [holidays, setHolidays] = useState<number[]>(policy.weekly_holidays);

  const previewPolicy: OfficePolicy = {
    ...policy,
    start_time: /^\d{2}:\d{2}$/.test(startTime) ? startTime : policy.start_time,
    working_hours: Number(workingHours) > 0 ? Number(workingHours) : policy.working_hours,
    grace_minutes: Number(graceMinutes) >= 0 ? Number(graceMinutes) : policy.grace_minutes,
    weekly_holidays: holidays,
  };

  function toggleDay(day: number) {
    setHolidays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)));
  }

  return (
    <ActionForm action={saveOfficeSettings}>
      <div className="policy-preview">
        <div>
          <span className="muted small">Shift window (IST)</span>
          <b>
            {formatTime24to12(previewPolicy.start_time)} – {shiftEndLabel(previewPolicy)}
          </b>
        </div>
        <div>
          <span className="muted small">Late marked after</span>
          <b>{lateCutoffLabel(previewPolicy)}</b>
        </div>
        <div>
          <span className="muted small">Weekly off</span>
          <b>{holidays.length ? holidays.map((d) => WEEKDAYS[d]).join(", ") : "None"}</b>
        </div>
      </div>

      <div className="grid-3">
        <div className="field">
          <label htmlFor="f-start_time">
            Office start time (IST) <span aria-hidden className="req">*</span>
          </label>
          <input
            id="f-start_time"
            name="start_time"
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
          <div className="preset-row">
            {PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                className={`preset-chip ${startTime === p.value ? "active" : ""}`}
                onClick={() => setStartTime(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="f-working_hours">
            Working hours / day <span aria-hidden className="req">*</span>
          </label>
          <input
            id="f-working_hours"
            name="working_hours"
            type="number"
            step="0.5"
            min="1"
            max="16"
            required
            value={workingHours}
            onChange={(e) => setWorkingHours(e.target.value)}
          />
          <p className="field-hint">Target hours for a full day (e.g. 8 or 8.5)</p>
        </div>

        <div className="field">
          <label htmlFor="f-grace_minutes">
            Grace period (minutes) <span aria-hidden className="req">*</span>
          </label>
          <input
            id="f-grace_minutes"
            name="grace_minutes"
            type="number"
            step="5"
            min="0"
            max="180"
            required
            value={graceMinutes}
            onChange={(e) => setGraceMinutes(e.target.value)}
          />
          <p className="field-hint">Check-ins after start + grace count as late</p>
        </div>
      </div>

      <div className="field">
        <label>Weekly holidays</label>
        <div className="weekday-grid">
          {WEEKDAYS.map((dayName, idx) => {
            const checked = holidays.includes(idx);
            return (
              <label key={dayName} className={`weekday-pill ${checked ? "active" : ""}`}>
                <input
                  type="checkbox"
                  name="weekly_holidays"
                  value={String(idx)}
                  checked={checked}
                  onChange={() => toggleDay(idx)}
                />
                <span>{dayName}</span>
              </label>
            );
          })}
        </div>
      </div>

      <hr />
      <h3>Annual leave quotas (days / year)</h3>
      <div className="grid-3">
        <TextField name="annual_casual_leave" label="Casual Leave" type="number" min={0} max={60} defaultValue={policy.annual_casual_leave} required />
        <TextField name="annual_sick_leave" label="Sick Leave" type="number" min={0} max={60} defaultValue={policy.annual_sick_leave} required />
        <TextField name="annual_earned_leave" label="Earned Leave" type="number" min={0} max={60} defaultValue={policy.annual_earned_leave} required />
      </div>

      <div>
        <SubmitButton pending="Saving timings…">Save office timings</SubmitButton>
      </div>
    </ActionForm>
  );
}
