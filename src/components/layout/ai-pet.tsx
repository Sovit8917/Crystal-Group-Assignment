"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/primitives";
import type { AiIntelligenceEnvelope } from "@/modules/insights/schema";

type ChatEntry =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; result: AiIntelligenceEnvelope }
  | { id: string; role: "error"; text: string };

function PetMascot({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 3L26 10.5L22 27H10L6 10.5L16 3Z"
        fill="url(#crystal-pet-grad)"
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="12.5" cy="15.5" r="1.6" fill="#0e1424" />
      <circle cx="19.5" cy="15.5" r="1.6" fill="#0e1424" />
      <path d="M13.5 19.5C14.8 20.8 17.2 20.8 18.5 19.5" stroke="#0e1424" strokeWidth="1.5" strokeLinecap="round" />
      <defs>
        <linearGradient id="crystal-pet-grad" x1="6" y1="3" x2="26" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e0f2fe" />
          <stop offset="0.55" stopColor="#93c5fd" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const MANAGER_SAMPLES = [
  "Who needs attention this month?",
  "Team attendance & punctuality today",
  "Summarize pending leave & overdue goals",
];

const EMPLOYEE_SAMPLES = [
  "How is my performance trend?",
  "Which of my goals need attention?",
  "Summarize my attendance this month",
];

export function AiPet({ role }: { role: "manager" | "employee" }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<ChatEntry[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [entries, busy, open]);

  async function askPet(text: string) {
    const q = text.trim();
    if (q.length < 3 || busy) return;

    setInput("");
    setEntries((prev) => [...prev, { id: crypto.randomUUID(), role: "user", text: q }]);
    setBusy(true);

    try {
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capability: "ask_crystal", question: q }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEntries((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "error", text: json.error ?? "Could not answer right now." },
        ]);
      } else {
        setEntries((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "assistant", result: json.result as AiIntelligenceEnvelope },
        ]);
      }
    } catch {
      setEntries((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "error", text: "Network error. Check your connection and try again." },
      ]);
    }
    setBusy(false);
  }

  const samples = role === "manager" ? MANAGER_SAMPLES : EMPLOYEE_SAMPLES;

  return (
    <div className="pet-root noprint">
      {open && (
        <section className="pet-panel" role="dialog" aria-label="Crystal Pet AI assistant">
          <header className="pet-head">
            <div className="pet-title">
              <span className="pet-avatar" aria-hidden="true">
                <PetMascot size={22} />
              </span>
              <div>
                <b>Crystal Pet AI</b>
                <small>
                  {role === "manager"
                    ? "Ask about any employee by name or team"
                    : "Your personal HR & performance assistant"}
                </small>
              </div>
            </div>
            <button
              type="button"
              className="pet-close"
              aria-label="Close Crystal Pet AI"
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={16} />
            </button>
          </header>

          <div ref={threadRef} className="pet-thread" aria-live="polite">
            {entries.length === 0 && !busy && (
              <div className="pet-welcome">
                <p className="small">
                  {role === "manager"
                    ? 'Hi! Ask me about any employee (e.g. "How is Sovit Sarbeswar Lenka doing?") or team attendance, goals, and reviews.'
                    : "Hi! Ask me about your performance trend, goals, attendance, or leave."}
                </p>
                <div className="preset-row">
                  {samples.map((s) => (
                    <button key={s} type="button" className="preset-chip" onClick={() => askPet(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {entries.map((item) => {
              if (item.role === "user") {
                return (
                  <div key={item.id} className="pet-msg pet-msg-user">
                    {item.text}
                  </div>
                );
              }
              if (item.role === "error") {
                return (
                  <div key={item.id} className="alert alert-error small">
                    {item.text}
                  </div>
                );
              }
              const r = item.result;
              return (
                <div key={item.id} className="pet-msg pet-msg-ai">
                  <div className="row small-gap">
                    {r.subjectName && <span className="badge">{r.subjectName}</span>}
                    <Badge tone={r.confidence === "high" ? "good" : r.confidence === "medium" ? "normal" : "low"}>
                      {r.confidence} confidence
                    </Badge>
                  </div>
                  <p className="pet-headline">{r.headline}</p>
                  <p className="small">{r.summary}</p>
                  {r.metrics && r.metrics.length > 0 && (
                    <div className="pet-metrics">
                      {r.metrics.slice(0, 4).map((m, idx) => (
                        <div key={idx}>
                          <span>{m.label}</span>
                          <b>{m.value}</b>
                        </div>
                      ))}
                    </div>
                  )}
                  {r.nextSteps.length > 0 && (
                    <ul className="ai-bullets small">
                      {r.nextSteps.slice(0, 3).map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  )}
                  <small className="muted">
                    {r.sources.length} data source{r.sources.length === 1 ? "" : "s"} · Advises only
                  </small>
                </div>
              );
            })}

            {busy && (
              <div className="pet-msg pet-msg-ai">
                <div className="row small-gap">
                  <span className="spinner dark" aria-hidden />
                  <span className="small muted">Checking authorized records…</span>
                </div>
              </div>
            )}
          </div>

          <form
            className="pet-form"
            onSubmit={(e) => {
              e.preventDefault();
              askPet(input);
            }}
          >
            <input
              ref={inputRef}
              type="text"
              maxLength={600}
              placeholder={
                role === "manager" ? "Ask about an employee (e.g. Sovit)…" : "Ask Crystal Pet…"
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || input.trim().length < 3}>
              Ask
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="pet-fab"
        aria-label={open ? "Close Crystal Pet AI" : "Open Crystal Pet AI"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <PetMascot size={26} />
        <span className="hide-sm">Ask Crystal</span>
      </button>
    </div>
  );
}
