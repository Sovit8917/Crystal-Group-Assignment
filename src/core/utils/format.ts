/** Office time zone & locale. Must match work_day() in database/migrations/004_attendance.sql. */
export const APP_TZ = "Asia/Kolkata";
export const APP_LOCALE = "en-IN";

function istParts(date: Date) {
  const parts = new Intl.DateTimeFormat(APP_LOCALE, {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
  };
}

/** Today's date (YYYY-MM-DD) in Indian Standard Time (Asia/Kolkata). */
export const todayLocal = () => {
  const p = istParts(new Date());
  return `${p.year}-${p.month}-${p.day}`;
};

export const today = todayLocal;

/** Current Indian calendar month (YYYY-MM) in Asia/Kolkata. */
export const currentMonth = () => todayLocal().slice(0, 7);

const parseCalendarDate = (d: string) => new Date(d.length === 7 ? `${d}-01T00:00:00+05:30` : d.length === 10 ? `${d}T00:00:00+05:30` : d);

export const monthLabel = (m: string, long = false) =>
  parseCalendarDate(m).toLocaleDateString(APP_LOCALE, {
    month: long ? "long" : "short",
    year: long ? "numeric" : "2-digit",
    timeZone: APP_TZ,
  });

/** "18 Dec 2026" (DD MMM YYYY) in IST. */
export const dateLabel = (d: string) =>
  parseCalendarDate(d).toLocaleDateString(APP_LOCALE, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: APP_TZ,
  });

/** "18 Dec 2026, 10:15 AM IST" in IST. */
export const dateTimeLabel = (d: string) => {
  const dt = new Date(d);
  const date = dt.toLocaleDateString(APP_LOCALE, { day: "2-digit", month: "short", year: "numeric", timeZone: APP_TZ });
  const time = dt.toLocaleTimeString(APP_LOCALE, { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: APP_TZ }).toUpperCase();
  return `${date}, ${time} IST`;
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

export const isIsoDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

export const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

/** "09:42 AM IST" in office time (Asia/Kolkata). */
export const timeLabel = (iso: string) =>
  `${new Date(iso).toLocaleTimeString(APP_LOCALE, { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: APP_TZ }).toUpperCase()} IST`;

/** "Fri, 18 Dec 2026" for a YYYY-MM-DD date in IST. */
export const dayLabel = (d: string) =>
  parseCalendarDate(d).toLocaleDateString(APP_LOCALE, { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: APP_TZ });

/** "7h 32m" from milliseconds. */
export const durationLabel = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};

/** Minutes after local midnight for an instant, in office time (Asia/Kolkata). */
export const minutesOfDay = (iso: string) => {
  const p = istParts(new Date(iso));
  return p.hour * 60 + p.minute;
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Day of week (0 = Sunday .. 6 = Saturday) for a YYYY-MM-DD date in IST. */
export const istDayOfWeek = (d: string): number => new Date(`${d}T12:00:00+05:30`).getUTCDay();

/** Shift a YYYY-MM-DD date by N days. */
export const shiftIsoDate = (d: string, by: number): string => {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + by);
  return dt.toISOString().slice(0, 10);
};

/** All YYYY-MM-DD dates in a YYYY-MM month. */
export const daysInMonth = (m: string): string[] => {
  const [y, mo] = m.split("-").map(Number) as [number, number];
  const count = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`);
};

/** All YYYY-MM-DD dates from start to end inclusive. */
export const dateRange = (start: string, end: string): string[] => {
  if (end < start) return [];
  const out: string[] = [];
  for (let cur = start; cur <= end && out.length < 366; cur = shiftIsoDate(cur, 1)) out.push(cur);
  return out;
};

/** Format "HH:MM" (24h) as "10:00 AM IST". */
export const formatTime24to12 = (hhmm: string): string => {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm} IST`;
};
