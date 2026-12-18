"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { APP_LOCALE, APP_TZ, formatTime24to12, timeLabel } from "@/core/utils/format";
import { checkIn, checkOut } from "./actions";
import { DEFAULT_OFFICE_SETTINGS, lateAfterMinutes, shiftEndLabel, type OfficePolicy } from "./rules";

type Props = {
  name: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  sessionStartAt?: string | null;
  workedSeconds?: number;
  serverNow: number;
  policy?: OfficePolicy;
  onLeaveLabel?: string | null;
  isHoliday?: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");
const hms = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

function istClockString(ms: number) {
  return new Date(ms)
    .toLocaleTimeString(APP_LOCALE, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
      timeZone: APP_TZ,
    })
    .toUpperCase();
}

function istDateHeader(ms: number) {
  return new Date(ms).toLocaleDateString(APP_LOCALE, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: APP_TZ,
  });
}

function isLateInstant(iso: string, policy: OfficePolicy) {
  const parts = new Intl.DateTimeFormat(APP_LOCALE, {
    timeZone: APP_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m > lateAfterMinutes(policy);
}

export function ClockCard({
  name,
  checkInAt,
  checkOutAt,
  sessionStartAt,
  workedSeconds = 0,
  serverNow,
  policy = DEFAULT_OFFICE_SETTINGS,
  onLeaveLabel,
  isHoliday,
}: Props) {
  const [offset] = useState(() => serverNow - Date.now());
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset), 1000);
    setNow(Date.now() + offset);
    return () => clearInterval(t);
  }, [offset]);

  const state = !checkInAt ? "idle" : checkOutAt ? "done" : "working";
  const targetHours = Number(policy.working_hours);
  const activeStart = sessionStartAt ?? checkInAt;
  const currentSessionMs = activeStart ? Math.max(0, (checkOutAt ? Date.parse(checkOutAt) : now) - Date.parse(activeStart)) : 0;
  const worked = checkInAt ? workedSeconds * 1000 + currentSessionMs : 0;
  const pct = Math.min(100, (worked / (targetHours * 3600_000)) * 100);
  const late = checkInAt ? isLateInstant(checkInAt, policy) : false;

  return (
    <section className={`clock clock-${state}`} aria-label="Web clock and attendance">
      <div className="clock-main">
        <div className="clock-top-row">
          <p className="clock-status">
            <span className="clock-dot" aria-hidden />
            {state === "idle" && (onLeaveLabel ? `Approved leave (${onLeaveLabel})` : isHoliday ? "Weekly holiday today" : "Not checked in yet")}
            {state === "working" && `Checked in at ${timeLabel(checkInAt!)}`}
            {state === "done" && `Day complete · ${timeLabel(checkInAt!)} to ${timeLabel(checkOutAt!)}`}
          </p>
          {late && <span className="badge badge-normal">Late arrival</span>}
          {!late && checkInAt && <span className="badge badge-good">On time</span>}
        </div>

        <p className="clock-time" aria-live="off">
          {hms(worked)}
        </p>

        <p className="clock-sub">
          {state === "idle"
            ? onLeaveLabel
              ? `You are on approved ${onLeaveLabel.toLowerCase()} today.`
              : isHoliday
                ? `Enjoy your weekly off, ${name}. You can still clock in if working today.`
                : `Good to see you, ${name}. Clock in when you start work.`
            : state === "working"
              ? "Live effective hours worked today (IST)"
              : "Total effective hours logged today"}
        </p>

        <div className="clock-bar" role="progressbar" aria-label="Progress to full day" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct}%` }} />
        </div>

        <div className="clock-meta-row">
          <span>Shift: {formatTime24to12(policy.start_time)} – {shiftEndLabel(policy)}</span>
          <span>·</span>
          <span>{targetHours}h target ({policy.grace_minutes}m grace)</span>
        </div>
      </div>

      <div className="clock-actions">
        <div className="clock-live-ist" aria-label="Current IST time">
          <span className="clock-ist-time">{istClockString(now)}</span>
          <span className="clock-ist-date">{istDateHeader(now)} · IST</span>
        </div>

        {state === "idle" && (
          <ActionForm action={checkIn} className="clock-form">
            <SubmitButton variant="light" pending="Checking in…">
              Web Clock-In
            </SubmitButton>
          </ActionForm>
        )}
        {state === "working" && (
          <ActionForm action={checkOut} className="clock-form">
            <SubmitButton variant="outline-light" pending="Checking out…">
              Clock-Out
            </SubmitButton>
          </ActionForm>
        )}
        {state === "done" && (
          <div className="clock-done-links">
            <ActionForm action={checkIn} className="clock-form">
              <SubmitButton variant="light" pending="Checking in…">
                Check in again
              </SubmitButton>
            </ActionForm>
            <Link href="/employee/attendance" className="btn btn-secondary">
              View log
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
