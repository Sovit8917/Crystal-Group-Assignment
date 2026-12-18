"use client";
import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/primitives";
import type { AiInsightHistoryItem } from "./cache";
import { capabilitiesForRole, AI_CAPABILITY_MAP } from "./capabilities";
import type { AiCapabilityId, AiIntelligenceEnvelope } from "./schema";

type EmployeeOption = {
  id: string;
  full_name: string;
  department: string | null;
  designation: string | null;
};

type KpiCard = {
  label: string;
  value: string;
  hint: string;
};

type Props = {
  role: "manager" | "employee";
  defaultMonth: string;
  defaultCompareMonth: string;
  employees: EmployeeOption[];
  initialHistory: AiInsightHistoryItem[];
  kpis: KpiCard[];
  chartsSlot?: ReactNode;
};

const CATEGORIES = ["All", "Performance", "Coaching", "Operations", "Assistant"] as const;

const CONFIDENCE_TONE: Record<"high" | "medium" | "low", "good" | "normal" | "low"> = {
  high: "good",
  medium: "normal",
  low: "low",
};

const PRIORITY_TONE: Record<"high" | "medium" | "low", "low" | "normal" | "good"> = {
  high: "low",
  medium: "normal",
  low: "good",
};

export function AiHub({
  role,
  defaultMonth,
  defaultCompareMonth,
  employees,
  initialHistory,
  kpis,
  chartsSlot,
}: Props) {
  const available = useMemo(() => capabilitiesForRole(role), [role]);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [selectedId, setSelectedId] = useState<AiCapabilityId>(available[0]?.id ?? "performance_analyst");
  const [employeeId, setEmployeeId] = useState<string>("");
  const [month, setMonth] = useState(defaultMonth);
  const [compareMonth, setCompareMonth] = useState(defaultCompareMonth);
  const [question, setQuestion] = useState("");
  const [focus, setFocus] = useState("");
  const [draftComment, setDraftComment] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AiIntelligenceEnvelope | null>(null);
  const [history, setHistory] = useState<AiInsightHistoryItem[]>(initialHistory);
  const [copied, setCopied] = useState(false);

  const meta = AI_CAPABILITY_MAP.get(selectedId) ?? available[0]!;
  const filteredCaps = useMemo(
    () => (category === "All" ? available : available.filter((c) => c.category === category)),
    [available, category],
  );

  async function runAnalysis(forceRefresh = false) {
    setBusy(true);
    setError("");
    setCopied(false);

    if (meta.requiresEmployeeTarget && role === "manager" && !employeeId) {
      setError("Please select an employee for this AI capability.");
      setBusy(false);
      return;
    }
    if (meta.supportsQuestion && question.trim().length < 3) {
      setError("Enter a question (at least 3 characters) for Crystal AI.");
      setBusy(false);
      return;
    }

    try {
      const payload = {
        capability: meta.id,
        ...(role === "manager" && meta.supportsEmployeeTarget && employeeId ? { employeeId } : {}),
        ...(meta.supportsMonth ? { month } : {}),
        ...(meta.supportsCompareMonth ? { compareMonth } : {}),
        ...(meta.supportsQuestion ? { question: question.trim() } : {}),
        ...(meta.supportsFocus && focus.trim() ? { focus: focus.trim() } : {}),
        ...(meta.supportsDraftComment && draftComment.trim() ? { draftComment: draftComment.trim() } : {}),
        forceRefresh,
      };

      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Could not generate AI intelligence.");
      } else {
        const envelope = json.result as AiIntelligenceEnvelope;
        setResult(envelope);
        // Refresh history list in the background
        fetch("/api/insights?limit=15")
          .then((r) => (r.ok ? r.json() : null))
          .then((h) => {
            if (h?.history) setHistory(h.history as AiInsightHistoryItem[]);
          })
          .catch(() => null);
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function deleteHistory(id: string) {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    await fetch(`/api/insights?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  }

  async function copyDraft(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="stack-lg">
      {/* Live data KPIs */}
      <div className="grid-4">
        {kpis.map((k) => (
          <div key={k.label} className="card stat">
            <span className="stat-label">{k.label}</span>
            <strong className="stat-value">{k.value}</strong>
            <small className="muted">{k.hint}</small>
          </div>
        ))}
      </div>

      {/* Interactive charts grounded in Supabase data */}
      {chartsSlot}

      {/* Main AI Intelligence Workspace */}
      <div className="ai-workspace">
        {/* Left: Capabilities & Controls */}
        <section className="card ai-controls" aria-label="AI capability selector">
          <div className="card-head">
            <div>
              <h2>AI Capabilities ({available.length})</h2>
              <p className="muted small">
                {role === "manager"
                  ? "Team-wide and employee-level intelligence from authorized Supabase records."
                  : "Personal performance, goal, attendance, and leave intelligence."}
              </p>
            </div>
          </div>

          <div className="tabs" role="tablist" aria-label="Capability category">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`ai-tab-btn${category === cat ? " active" : ""}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="ai-cap-grid" role="listbox" aria-label="Select AI capability">
            {filteredCaps.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`ai-cap-card${active ? " active" : ""}`}
                  onClick={() => {
                    setSelectedId(c.id);
                    setError("");
                  }}
                >
                  <div className="ai-cap-top">
                    <b>{c.title}</b>
                    <span className="ai-cat-tag">{c.category}</span>
                  </div>
                  <p className="muted small">{c.description}</p>
                </button>
              );
            })}
          </div>

          <hr />

          {/* Dynamic Parameters for Selected Capability */}
          <div className="form" aria-label="Analysis parameters">
            <div className="ai-selected-banner">
              <Icon name="sparkles" size={18} className="nav-icon" />
              <div>
                <b>{meta.title}</b>
                <p className="muted small">{meta.description}</p>
              </div>
            </div>

            {role === "manager" && meta.supportsEmployeeTarget && (
              <div className="field">
                <label htmlFor="ai-employee">
                  Scope / Employee {meta.requiresEmployeeTarget && <span className="req">*</span>}
                </label>
                <select
                  id="ai-employee"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                >
                  {!meta.requiresEmployeeTarget && <option value="">Entire active team</option>}
                  {meta.requiresEmployeeTarget && <option value="">Select an employee…</option>}
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name}
                      {emp.department ? ` (${emp.department})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(meta.supportsMonth || meta.supportsCompareMonth) && (
              <div className={meta.supportsCompareMonth ? "grid-2" : "field"}>
                {meta.supportsMonth && (
                  <div className="field">
                    <label htmlFor="ai-month">Primary month</label>
                    <input
                      id="ai-month"
                      type="month"
                      value={month}
                      max={defaultMonth}
                      onChange={(e) => setMonth(e.target.value)}
                    />
                  </div>
                )}
                {meta.supportsCompareMonth && (
                  <div className="field">
                    <label htmlFor="ai-compare-month">Compare with</label>
                    <input
                      id="ai-compare-month"
                      type="month"
                      value={compareMonth}
                      max={defaultMonth}
                      onChange={(e) => setCompareMonth(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}

            {meta.supportsQuestion && (
              <div className="field">
                <label htmlFor="ai-question">
                  Ask Crystal AI <span className="req">*</span>
                </label>
                <textarea
                  id="ai-question"
                  rows={3}
                  maxLength={600}
                  placeholder="Ask a question about performance, goals, attendance, or leave…"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                />
                {meta.samplePrompts && (
                  <div className="preset-row">
                    {meta.samplePrompts.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        className="preset-chip"
                        onClick={() => setQuestion(sample)}
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {meta.supportsFocus && (
              <div className="field">
                <label htmlFor="ai-focus">Focus or context (optional)</label>
                <input
                  id="ai-focus"
                  type="text"
                  maxLength={300}
                  placeholder="e.g. Technical delivery, cross-team collaboration, Q1 readiness"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                />
              </div>
            )}

            {meta.supportsDraftComment && (
              <div className="field">
                <label htmlFor="ai-draft">Existing draft notes to refine (optional)</label>
                <textarea
                  id="ai-draft"
                  rows={3}
                  maxLength={2000}
                  placeholder="Paste rough bullet points or a draft review comment to polish…"
                  value={draftComment}
                  onChange={(e) => setDraftComment(e.target.value)}
                />
              </div>
            )}

            <div className="row">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runAnalysis(false)}
              >
                {busy && <span className="spinner" aria-hidden />}
                {busy ? "Analyzing authorized data…" : `Run ${meta.title}`}
              </button>
              {result && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => runAnalysis(true)}
                >
                  Refresh (bypass cache)
                </button>
              )}
            </div>

            {error && (
              <p className="alert alert-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </section>

        {/* Right: Structured AI Output + History */}
        <div className="stack-lg">
          <section className="card ai-output" aria-live="polite" aria-label="AI intelligence output">
            {busy && (
              <div className="stack">
                <div className="card-head">
                  <h2>Synthesizing {meta.title}…</h2>
                  <span className="badge badge-info">Querying Supabase &amp; Gemini</span>
                </div>
                <div className="skeleton-stack" aria-hidden>
                  <i /> <i /> <i />
                </div>
              </div>
            )}

            {!busy && !result && (
              <div className="empty">
                <p className="empty-title">Ready to generate intelligence</p>
                <p className="muted small">
                  Choose any of the {available.length} AI capabilities, configure the scope or month, and run analysis.
                  Every response cites its Supabase data sources, confidence level, and limitations.
                </p>
              </div>
            )}

            {!busy && result && (
              <div className="insight">
                <div className="card-head">
                  <div className="row small-gap">
                    <Badge tone={CONFIDENCE_TONE[result.confidence]}>
                      {result.confidence} confidence
                    </Badge>
                    <span className="badge">{result.cached ? "Cached" : "Live"}</span>
                    <span className="badge badge-info">{result.model}</span>
                    {result.subjectName && <span className="badge">{result.subjectName}</span>}
                  </div>
                  <small className="muted">
                    {new Date(result.generatedAt).toLocaleString()}
                  </small>
                </div>

                <div>
                  <p className="insight-headline">{result.headline}</p>
                  <p style={{ marginTop: 6 }}>{result.summary}</p>
                </div>

                {result.metrics && result.metrics.length > 0 && (
                  <div className="mini-stats">
                    {result.metrics.map((m, idx) => (
                      <div key={idx}>
                        <span>{m.label}</span>
                        <b>{m.value}</b>
                      </div>
                    ))}
                  </div>
                )}

                <div className="insight-grid">
                  {result.highlights.length > 0 && (
                    <div className="insight-block">
                      <h3>Key highlights</h3>
                      <ul>
                        {result.highlights.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.risks.length > 0 && (
                    <div className="insight-block">
                      <h3>Risks &amp; watch-outs</h3>
                      <ul>
                        {result.risks.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {result.recommendations.length > 0 && (
                  <div className="stack">
                    <h3>Recommendations</h3>
                    <div className="ai-rec-grid">
                      {result.recommendations.map((rec, i) => (
                        <div key={i} className="ai-rec-card">
                          <div className="card-head">
                            <b>{rec.title}</b>
                            <div className="row small-gap">
                              {rec.timeframe && <span className="badge">{rec.timeframe}</span>}
                              <Badge tone={PRIORITY_TONE[rec.priority]}>{rec.priority}</Badge>
                            </div>
                          </div>
                          <p className="muted small">{rec.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.nextSteps.length > 0 && (
                  <div className="insight-block">
                    <h3>Actionable next steps</h3>
                    <ul>
                      {result.nextSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.questions && result.questions.length > 0 && (
                  <div className="insight-block">
                    <h3>1:1 &amp; reflection questions</h3>
                    <ul>
                      {result.questions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.draftText && (
                  <div className="insight-block">
                    <div className="card-head">
                      <h3>Generated draft</h3>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => copyDraft(result.draftText!)}
                      >
                        {copied ? "Copied" : "Copy text"}
                      </button>
                    </div>
                    <p className="rewrite">{result.draftText}</p>
                  </div>
                )}

                {result.suggestedGoals && result.suggestedGoals.length > 0 && (
                  <div className="stack">
                    <h3>Suggested SMART goals</h3>
                    <div className="ai-rec-grid">
                      {result.suggestedGoals.map((g, i) => (
                        <div key={i} className="ai-rec-card">
                          <div className="card-head">
                            <b>{g.title}</b>
                            <span className="badge badge-info">{g.targetDays} days</span>
                          </div>
                          <p className="muted small">{g.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <details className="disclosure">
                  <summary>Sources, confidence &amp; limitations</summary>
                  <div className="stack" style={{ marginTop: 10 }}>
                    <p className="small muted">
                      <b>Confidence rationale:</b> {result.confidenceReason}
                    </p>
                    {result.limitations.length > 0 && (
                      <div>
                        <b className="small">Limitations</b>
                        <ul className="ai-bullets">
                          {result.limitations.map((lim, i) => (
                            <li key={i} className="small muted">
                              {lim}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {result.sources.length > 0 && (
                      <div>
                        <b className="small">Authorized Supabase sources</b>
                        <ul className="ai-sources-list">
                          {result.sources.map((src, i) => (
                            <li key={i} className="small">
                              <b>{src.label}:</b> <span className="muted">{src.detail}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </details>

                <p className="alert alert-info small">{result.advisoryNotice}</p>
              </div>
            )}
          </section>

          {/* AI Insight History */}
          <section className="card" aria-label="Recent AI insight history">
            <div className="card-head">
              <div>
                <h2>AI Insight History</h2>
                <p className="muted small">Your recent saved analyses (private to your account).</p>
              </div>
            </div>

            {history.length === 0 ? (
              <p className="muted small">No saved insights yet. Run any capability above to build your history.</p>
            ) : (
              <ul className="history">
                {history.map((item) => {
                  const capTitle = AI_CAPABILITY_MAP.get(item.capability)?.title ?? item.capability;
                  return (
                    <li key={item.id} className="ai-history-item">
                      <div className="card-head">
                        <div className="row small-gap">
                          <b>{capTitle}</b>
                          {item.subjectName && <span className="badge">{item.subjectName}</span>}
                          <Badge tone={CONFIDENCE_TONE[item.confidence]}>{item.confidence}</Badge>
                        </div>
                        <div className="row small-gap">
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => {
                              setSelectedId(item.capability);
                              setResult(item.output);
                              setError("");
                            }}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            aria-label={`Delete ${capTitle} history item`}
                            onClick={() => deleteHistory(item.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <p className="muted small">{item.output.headline}</p>
                      <small className="muted">
                        {item.model} · {new Date(item.createdAt).toLocaleString()}
                      </small>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
