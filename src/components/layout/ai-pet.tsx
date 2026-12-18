"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/primitives";
import type { AiIntelligenceEnvelope } from "@/modules/insights/schema";

type ChatEntry =
  | { id: string; role: "user"; text: string; time: string }
  | { id: string; role: "assistant"; result: AiIntelligenceEnvelope; time: string }
  | { id: string; role: "error"; text: string; time: string };

type PetMood = "idle" | "thinking" | "happy";

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function PetMascot({ size = 40, mood = "idle" }: { size?: number; mood?: PetMood }) {
  return (
    <img
      src="/crystal-pet.jpg"
      alt=""
      width={size}
      height={size}
      className={`pet-photo pet-mood-${mood}`}
      aria-hidden="true"
    />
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
  const [mood, setMood] = useState<PetMood>("idle");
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
    setEntries((prev) => [...prev, { id: crypto.randomUUID(), role: "user", text: q, time: nowTime() }]);
    setBusy(true);
    setMood("thinking");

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
          { id: crypto.randomUUID(), role: "error", text: json.error ?? "Could not answer right now.", time: nowTime() },
        ]);
        setMood("idle");
      } else {
        setEntries((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "assistant", result: json.result as AiIntelligenceEnvelope, time: nowTime() },
        ]);
        setMood("happy");
        setTimeout(() => setMood("idle"), 2600);
      }
    } catch {
      setEntries((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "error", text: "Network error. Check your connection and try again.", time: nowTime() },
      ]);
      setMood("idle");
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
              <span className="pet-habitat" aria-hidden="true">
                <PetMascot size={38} mood={mood} />
              </span>
              <div>
                <div className="row small-gap">
                  <b>Crystal Pet AI</b>
                  <span className="pet-live-dot" aria-hidden="true" />
                </div>
                <small>
                  {busy
                    ? "Looking through live records…"
                    : mood === "happy"
                      ? "Here is what I found!"
                      : role === "manager"
                        ? "Ask about any employee by name or team"
                        : "Your personal HR companion"}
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
                    ? 'Hi! I’m Crystal. Ask me about any employee (like "How is Sovit Sarbeswar Lenka doing?") or check team attendance, goals, and reviews.'
                    : "Hi! I’m Crystal. Ask me about your performance trend, goals, attendance, or leave."}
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
                  <div key={item.id} className="pet-bubble-wrap pet-bubble-user">
                    <div className="pet-msg pet-msg-user">{item.text}</div>
                    <span className="pet-time">{item.time}</span>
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
                <div key={item.id} className="pet-bubble-wrap pet-bubble-ai">
                  <div className="pet-msg pet-msg-ai">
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
                  <span className="pet-time">{item.time}</span>
                </div>
              );
            })}

            {busy && (
              <div className="pet-msg pet-msg-ai pet-typing-row">
                <div className="pet-typing" aria-label="Crystal Pet is thinking">
                  <i /> <i /> <i />
                </div>
                <span className="small muted">Checking authorized Supabase records…</span>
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

      <div className="pet-launcher">
        {!open && (
          <button
            type="button"
            className="pet-speech"
            onClick={() => setOpen(true)}
            aria-label="Open Crystal Pet AI: May I help?"
          >
            <span className="pet-live-dot" aria-hidden="true" />
            <span>May I help?</span>
          </button>
        )}
        <button
          type="button"
          className={`pet-orb${open ? " open" : ""}`}
          aria-label={open ? "Close Crystal Pet AI" : "Open Crystal Pet AI"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          onMouseEnter={() => !busy && setMood("happy")}
          onMouseLeave={() => !busy && setMood("idle")}
        >
          <span className="pet-orb-float">
            <PetMascot size={64} mood={open ? mood : busy ? "thinking" : mood} />
          </span>
          <span className="pet-orb-shadow" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
