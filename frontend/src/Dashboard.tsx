import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { supabase } from "./auth/supabase";

type EvidenceItem = { text: string; quote: string; explanation: string };
type MissingItem = { field: string; why_it_matters: string; status: "To be confirmed" };
type QuestionItem = { question: string; priority: "High" | "Medium" | "Low"; reason: string };
type AnalysisResult = {
  project_title: string;
  project_summary: string;
  confirmed: EvidenceItem[];
  unclear: EvidenceItem[];
  missing: MissingItem[];
  deliverables: string[];
  questions: QuestionItem[];
  editable_brief: string;
  checklist: string[];
  assumptions_to_avoid: string[];
};
type HistoryEntry = { id: string; request: string; result: AnalysisResult; createdAt: string };
type DashboardSection = "dashboard" | "new" | "templates" | "insights" | "history" | "settings";
type WorkspaceTemplate = { category: string; icon: string; title: string; description: string; request: string };
type ConnectionState = { status: "idle" | "checking" | "connected" | "unavailable"; message: string };

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const HISTORY_KEY = "briefready.analysis-history";
const SAMPLE_REQUEST = "I need a modern website for my bakery. It should have a menu, online ordering and a contact page. Please finish it ASAP. My budget is ₹20,000.";
const REQUEST_TEMPLATES: WorkspaceTemplate[] = [
  { category: "WEB & DIGITAL", icon: "◫", title: "Website project", description: "Scope pages, features, content, and launch expectations.", request: "We need a website for our business. The main goal is to explain our services and help visitors get in touch. We would like it to feel polished and easy to use. We have an existing logo and some photos." },
  { category: "BRAND & CREATIVE", icon: "✳", title: "Brand identity", description: "Clarify the audience, visual direction, and final brand assets.", request: "We need a refreshed brand identity for our growing company. We want it to feel modern and distinctive, and it should work across our website and social channels. We have a few references we can share." },
  { category: "PRODUCT & SOFTWARE", icon: "⌘", title: "Product feature", description: "Define user needs, behavior, edge cases, and success criteria.", request: "We want to add a new feature to our product so customers can manage their projects in one place. It should be simple to use and work well on mobile. We would like to launch it soon." },
];

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function readHistory(historyKey: string): HistoryEntry[] {
  try {
    const saved = localStorage.getItem(historyKey);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed as HistoryEntry[] : [];
  } catch (error) {
    console.error("Could not read BriefReady analysis history.", error);
    return [];
  }
}

function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const requestField = useRef<HTMLTextAreaElement>(null);
  const noticeTimeout = useRef<number | null>(null);
  const historyKey = `${HISTORY_KEY}:${user?.id ?? "signed-out"}`;
  const [request, setRequest] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [brief, setBrief] = useState("");
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [history, setHistory] = useState<HistoryEntry[]>(() => readHistory(historyKey));
  const [menuOpen, setMenuOpen] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>({ status: "idle", message: "" });
  const [signOutError, setSignOutError] = useState("");

  const path = location.pathname.replace(/\/+$/, "");
  const section: DashboardSection = path.endsWith("/history")
    ? "history"
    : path.endsWith("/settings")
      ? "settings"
      : path.endsWith("/templates")
        ? "templates"
        : path.endsWith("/insights")
          ? "insights"
      : path.endsWith("/new")
        ? "new"
        : "dashboard";

  const completedCount = useMemo(() => Object.values(checked).filter(Boolean).length, [checked]);
  const findingsTotal = result
    ? result.confirmed.length + result.unclear.length + result.missing.length
    : 0;
  const confirmedShare = result && findingsTotal ? result.confirmed.length / findingsTotal * 100 : 0;
  const unclearShare = result && findingsTotal ? result.unclear.length / findingsTotal * 100 : 0;
  const missingShare = result && findingsTotal ? result.missing.length / findingsTotal * 100 : 0;
  const insights = useMemo(() => history.reduce(
    (totals, entry) => ({
      confirmed: totals.confirmed + entry.result.confirmed.length,
      unclear: totals.unclear + entry.result.unclear.length,
      missing: totals.missing + entry.result.missing.length,
      deliverables: totals.deliverables + entry.result.deliverables.length,
    }),
    { confirmed: 0, unclear: 0, missing: 0, deliverables: 0 },
  ), [history]);

  useEffect(() => {
    try {
      localStorage.setItem(historyKey, JSON.stringify(history));
    } catch (storageError) {
      console.error("Could not save BriefReady analysis history.", storageError);
    }
  }, [history, historyKey]);

  useEffect(() => {
    if (section === "new") {
      window.setTimeout(() => requestField.current?.focus(), 100);
    }
  }, [section]);

  useEffect(() => () => {
    if (noticeTimeout.current !== null) window.clearTimeout(noticeTimeout.current);
  }, []);

  async function analyseRequest() {
    if (request.trim().length < 20) {
      setError("Please enter a project request with at least 20 characters.");
      return;
    }
    if (!supabase) {
      setError("Supabase authentication is not configured. Check frontend/.env and restart Vite.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");
    setResult(null);
    setChecked({});

    try {
      const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!currentSession?.access_token) {
        throw new Error("Your sign-in session is unavailable. Sign in again before analysing a request.");
      }

      const sendAnalysisRequest = (accessToken: string) => fetch(`${API_BASE_URL}/api/analyse`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ request: request.trim() }),
      });

      let response = await sendAnalysisRequest(currentSession.access_token);
      if (response.status === 401) {
        const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) throw refreshError;
        if (!refreshedSession?.access_token) {
          throw new Error("Your sign-in session has expired. Sign in again before analysing a request.");
        }
        response = await sendAnalysisRequest(refreshedSession.access_token);
      }

      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = payload && typeof payload === "object" && "detail" in payload ? String(payload.detail) : "";
        throw new Error(detail || `Request failed (${response.status}).`);
      }

      const data = payload as AnalysisResult;
      setResult(data);
      setBrief(data.editable_brief);
      setHistory((previous) => [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, request: request.trim(), result: data, createdAt: new Date().toISOString() },
        ...previous,
      ].slice(0, 30));
      navigate("/dashboard");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(message.includes("Failed to fetch")
        ? `Cannot reach the BriefReady backend. Make sure FastAPI is running at ${API_BASE_URL}.`
        : message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy(value: string, label: string) {
    const success = await copyText(value);
    setNotice(success ? `${label} copied to clipboard.` : "Clipboard access failed. Please select and copy the text manually.");
    if (noticeTimeout.current !== null) window.clearTimeout(noticeTimeout.current);
    noticeTimeout.current = window.setTimeout(() => setNotice(""), 3000);
  }

  async function checkBackendConnection() {
    setConnection({ status: "checking", message: "Checking the FastAPI service…" });
    try {
      const response = await fetch(`${API_BASE_URL}/health`, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Health check failed (${response.status}).`);
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("status" in payload) || typeof payload.status !== "string" || !("ai_configured" in payload) || typeof payload.ai_configured !== "boolean") {
        throw new Error("The backend returned an unexpected health-check response.");
      }

      const status = payload.status;
      const aiConfigured = payload.ai_configured;
      const model = "model" in payload && typeof payload.model === "string" ? payload.model : "not reported";
      setConnection({
        status: status === "healthy" ? "connected" : "unavailable",
        message: status === "healthy"
          ? `API is healthy · Gemini ${aiConfigured ? "is configured" : "key is not configured"} · ${model}`
          : `API responded with status: ${status}`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The backend health check failed.";
      setConnection({ status: "unavailable", message });
    }
  }

  function exportHistory() {
    const file = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "briefready-analysis-history.json";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clearHistory() {
    if (history.length && window.confirm("Delete all saved analyses from this browser? This cannot be undone.")) {
      setHistory([]);
    }
  }

  function loadHistoryEntry(entry: HistoryEntry) {
    setRequest(entry.request);
    setResult(entry.result);
    setBrief(entry.result.editable_brief);
    setChecked({});
    setError("");
    navigate("/dashboard");
  }

  function beginNewAnalysis() {
    setResult(null);
    setBrief("");
    setChecked({});
    setError("");
    setNotice("");
  }

  async function signOutFromWorkspace() {
    setSignOutError("");
    try {
      await signOut();
      window.location.replace("/");
    } catch (signOutFailure) {
      setSignOutError(signOutFailure instanceof Error ? signOutFailure.message : "Could not sign out. Please try again.");
    }
  }

  const completeBrief = result
    ? `${result.project_title}\n\n${brief}\n\nDeliverables:\n${result.deliverables.map((item) => `- ${item}`).join("\n")}`
    : "";

  return (
    <div className="dashboard-app">
      {notice && (
        <div className={`copy-toast ${notice.includes("copied") ? "copy-toast-success" : "copy-toast-error"}`} role="status" aria-live="polite">
          <span className="copy-toast-icon" aria-hidden="true">{notice.includes("copied") ? "✓" : "!"}</span>
          <span>{notice}</span>
        </div>
      )}
      {menuOpen && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`dashboard-sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link to="/" className="workspace-brand" aria-label="BriefReady home"><span className="workspace-brand-mark">✦</span><span>Brief<span>Ready</span></span></Link>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="workspace-nav" aria-label="Workspace navigation" onClick={() => setMenuOpen(false)}>
          <Link className={section === "dashboard" ? "active" : ""} to="/dashboard"><span>⌂</span>Dashboard</Link>
          <Link className={section === "new" ? "active" : ""} to="/dashboard/new" onClick={beginNewAnalysis}><span>＋</span>New Analysis</Link>
          <Link className={section === "templates" ? "active" : ""} to="/dashboard/templates"><span>▤</span>Templates</Link>
          <Link className={section === "insights" ? "active" : ""} to="/dashboard/insights"><span>▥</span>Insights</Link>
          <Link className={section === "history" ? "active" : ""} to="/dashboard/history"><span>◷</span>History</Link>
        </nav>
        <div className="sidebar-label sidebar-label-lower">PREFERENCES</div>
        <nav className="workspace-nav" aria-label="Preferences" onClick={() => setMenuOpen(false)}>
          <Link className={section === "settings" ? "active" : ""} to="/dashboard/settings"><span>⚙</span>Settings</Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-promo"><span className="promo-sparkle">✦</span><strong>Better briefs,<br />brighter projects.</strong><p>Start with the details that matter.</p><Link to="/dashboard/new" onClick={() => { beginNewAnalysis(); setMenuOpen(false); }}>Get started <span>→</span></Link></div>
          <div className="sidebar-account">
            <span className="sidebar-account-avatar" aria-hidden="true">{user?.email?.[0]?.toUpperCase() || "B"}</span>
            <div className="sidebar-account-copy"><strong>Signed in</strong><small title={user?.email || ""}>{user?.email || "BriefReady account"}</small></div>
            <button className="sidebar-signout" type="button" onClick={signOutFromWorkspace} aria-label="Log out" title="Log out">↪ <span>Log out</span></button>
          </div>
          {signOutError && <p className="sidebar-signout-error" role="alert">{signOutError}</p>}
          <Link to="/" className="back-home">← <span>Back to home</span></Link>
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="workspace-topbar">
          <button className="menu-toggle" type="button" aria-label="Open navigation menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>☰</button>
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{section === "new" ? "New Analysis" : section[0].toUpperCase() + section.slice(1)}</strong></div>
          <div className="topbar-profile"><span className="workspace-online" /> AI-powered workspace <button className="profile-avatar" type="button" onClick={signOutFromWorkspace} aria-label="Log out" title="Log out">{user?.email?.[0]?.toUpperCase() || "B"}</button></div>
        </header>

        <main className="workspace-content">
          {section === "templates" ? (
            <section className="page-section templates-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">A THOUGHTFUL PLACE TO START</span><h1>Project templates</h1><p>Use a guided starting point when you’re not sure what to include in a client request.</p></div></div>
              <div className="template-grid">{REQUEST_TEMPLATES.map((template) => (
                <article className="template-card" key={template.title}>
                  <div className="template-card-top"><span className="template-icon">{template.icon}</span><span>{template.category}</span></div>
                  <h2>{template.title}</h2><p>{template.description}</p>
                  <button className="template-use-button" type="button" onClick={() => { beginNewAnalysis(); setRequest(template.request); navigate("/dashboard/new"); }}>Use this template <span>→</span></button>
                </article>
              ))}</div>
              <div className="template-note"><span>✦</span><p><strong>Templates are starting points, not assumptions.</strong> Review and tailor every request before sending it for AI analysis.</p></div>
            </section>
          ) : section === "insights" ? (
            <section className="page-section insights-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">YOUR PROJECT SNAPSHOT</span><h1>Workspace insights</h1><p>A quick look at the project details and open decisions across your saved analyses.</p></div><Link className="button-primary" to="/dashboard/new" onClick={beginNewAnalysis}>＋ New analysis</Link></div>
              {history.length ? <>
                <div className="insight-stat-grid">
                  <article className="insight-stat"><span className="insight-stat-icon">◷</span><span className="insight-stat-label">ANALYSES SAVED</span><strong>{history.length}</strong><small>On this device</small></article>
                  <article className="insight-stat insight-green"><span className="insight-stat-icon">✓</span><span className="insight-stat-label">CONFIRMED DETAILS</span><strong>{insights.confirmed}</strong><small>Grounded in client requests</small></article>
                  <article className="insight-stat insight-amber"><span className="insight-stat-icon">?</span><span className="insight-stat-label">OPEN QUESTIONS</span><strong>{insights.unclear + insights.missing}</strong><small>{insights.unclear} unclear · {insights.missing} missing</small></article>
                  <article className="insight-stat insight-purple"><span className="insight-stat-icon">↗</span><span className="insight-stat-label">DELIVERABLES</span><strong>{insights.deliverables}</strong><small>Across saved projects</small></article>
                </div>
                <div className="settings-card insight-recent"><div className="settings-card-title"><span className="settings-icon">◷</span><div><h2>Recent projects</h2><p>Continue an analysis or review its saved details.</p></div><Link to="/dashboard/history">View all <span>→</span></Link></div>
                  {history.slice(0, 5).map((entry) => <button className="insight-project-row" type="button" key={entry.id} onClick={() => loadHistoryEntry(entry)}><span><strong>{entry.result.project_title}</strong><small>{entry.request}</small></span><span className="insight-project-count">{entry.result.questions.length} questions</span><span className="history-arrow">→</span></button>)}
                </div>
              </> : <div className="history-empty"><span>▥</span><h2>Your insights will grow with your workspace</h2><p>Run an analysis to see confirmed details, open questions, and requested deliverables across your projects.</p><Link className="button-primary" to="/dashboard/new">Start an analysis <span>→</span></Link></div>}
            </section>
          ) : section === "history" ? (
            <section className="page-section history-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">YOUR WORKSPACE</span><h1>Analysis history</h1><p>Pick up where you left off. Your recent analyses are saved for this account on this device.</p></div><Link className="button-primary" to="/dashboard/new" onClick={beginNewAnalysis}>＋ New analysis</Link></div>
              {history.length ? <div className="history-list">{history.map((entry) => (
                <button className="history-item" type="button" key={entry.id} onClick={() => loadHistoryEntry(entry)}>
                  <span className="history-icon">✳</span><span className="history-copy"><strong>{entry.result.project_title || "Project analysis"}</strong><span>{entry.request}</span></span><span className="history-date">{new Date(entry.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span><span className="history-arrow">→</span>
                </button>
              ))}</div> : <div className="history-empty"><span>◷</span><h2>No analyses yet</h2><p>Your completed analyses will appear here for quick access.</p><Link className="button-primary" to="/dashboard/new">Analyse a request <span>→</span></Link></div>}
            </section>
          ) : section === "settings" ? (
            <section className="page-section settings-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">WORKSPACE PREFERENCES</span><h1>Settings</h1><p>Manage access, check your AI connection, and control the data saved in this browser.</p></div></div>
              <div className="settings-card"><div className="settings-card-title"><span className="settings-icon">◉</span><div><h2>Account</h2><p>Your workspace is secured with Supabase Auth.</p></div><span className="settings-pill">Signed in</span></div><div className="settings-row"><div><strong>{user?.email || "Signed-in user"}</strong><p>Analysis history is kept separately for this account in this browser.</p></div><button className="settings-danger-button" type="button" onClick={signOutFromWorkspace}>Sign out</button></div>{signOutError && <p className="auth-form-error" role="alert">{signOutError}</p>}</div>
              <div className="settings-card"><div className="settings-card-title"><span className="settings-icon">✳</span><div><h2>AI analysis connection</h2><p>Check whether this workspace can reach the FastAPI service.</p></div><button className="settings-small-button" type="button" onClick={checkBackendConnection} disabled={connection.status === "checking"}>{connection.status === "checking" ? "Checking…" : "Test connection"}</button></div><div className="settings-row"><div><strong>API endpoint</strong><p>Analysis requests and health checks use this address.</p></div><code>{API_BASE_URL}</code></div><div className={`connection-feedback connection-${connection.status}`} role={connection.status === "unavailable" ? "alert" : "status"}>{connection.status === "idle" ? "Connection has not been tested yet." : connection.message}</div></div>
              <div className="settings-card"><div className="settings-card-title"><span className="settings-icon">◷</span><div><h2>Analysis data</h2><p>Manage the recent analysis history saved on this device.</p></div><span className="settings-count">{history.length} / 30</span></div><div className="settings-row"><div><strong>Export history</strong><p>Download your saved analysis records as a JSON file.</p></div><button className="settings-secondary-button" type="button" onClick={exportHistory} disabled={!history.length}>Export JSON</button></div><div className="settings-row"><div><strong>Clear local history</strong><p>This only removes the saved history in this browser.</p></div><button className="settings-danger-button" type="button" onClick={clearHistory} disabled={!history.length}>Clear history</button></div></div>
              <p className="settings-note">Your Gemini API key remains on the backend. Analysis history stays in this browser and is separated by account; it is not synced to Supabase.</p>
            </section>
          ) : (
            <section className="page-section analysis-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">{section === "new" ? "START WITH THE DETAILS" : "WELCOME BACK"}</span><h1>{section === "new" ? "New project analysis" : "Let’s make it clear."}</h1><p>Turn a client request into a thoughtful brief, with the right questions to move forward.</p></div>{history.length > 0 && <Link to="/dashboard/history" className="recent-link">View history <span>→</span></Link>}</div>
              <section className="analysis-entry-card">
                <div className="entry-card-heading"><div><span className="entry-step">01 <i /> NEW ANALYSIS</span><h2>What did your client ask for?</h2><p>Paste a project request, notes, or an early idea. We’ll help you separate what’s known from what still needs a conversation.</p></div><div className="entry-sparkle">✦</div></div>
                <label className="field-label" htmlFor="request">CLIENT REQUEST</label>
                <textarea ref={requestField} id="request" value={request} onChange={(event) => setRequest(event.target.value)} placeholder="Example: I need a modern website for my bakery. It should have..." maxLength={15000} />
                <div className="textarea-meta"><span>Rough notes are welcome. Avoid passwords or sensitive personal data.</span><span>{request.length.toLocaleString()}/15,000</span></div>
                <div className="input-actions"><button className="sample-button" onClick={() => { setRequest(SAMPLE_REQUEST); setError(""); }} type="button">↳ Load sample request</button><button className="button-primary analyse-button" onClick={analyseRequest} disabled={loading || request.trim().length < 20} type="button">{loading ? <><span className="spinner" /> Analysing...</> : <>Analyse request <span>→</span></>}</button></div>
                {error && <div className="error-banner" role="alert">{error}</div>}
                <div className="privacy-note"><span>⌑</span> Your request is sent to the AI provider through the backend for analysis.</div>
              </section>

              {result ? (
                <section className="results-section" aria-live="polite">
                  <header className="results-heading">
                    <div className="results-heading-copy">
                      <span className="analysis-result-kicker"><i /> ANALYSIS COMPLETE <span>· Evidence-led project brief</span></span>
                      <h2>{result.project_title || "Your project analysis"}</h2>
                      <p>{result.project_summary}</p>
                      <div className="results-heading-meta">
                        <span><i /> {result.confirmed.length} confirmed</span>
                        <span><i /> {result.unclear.length + result.missing.length} open items</span>
                        <span><i /> {result.questions.length} questions</span>
                      </div>
                    </div>
                    <div className="results-actions">
                      <button className="outline-button" onClick={() => handleCopy(completeBrief, "Project brief")} type="button">▣ <span>Copy complete brief</span></button>
                      <button className="text-button new-analysis-button" onClick={beginNewAnalysis} type="button">＋ New analysis</button>
                    </div>
                  </header>
                  <div className="analysis-overview">
                    <div className="analysis-overview-copy">
                      <span className="analysis-overview-label">AT A GLANCE</span>
                      <h3>{findingsTotal} project details organized</h3>
                      <p>Review what is explicit, what needs clarification, and what the client has not provided yet.</p>
                    </div>
                    <div className="analysis-breakdown">
                      <div
                        className="analysis-breakdown-bar"
                        role="img"
                        aria-label={`${result.confirmed.length} confirmed, ${result.unclear.length} unclear, and ${result.missing.length} missing items`}
                      >
                        <span className="breakdown-confirmed" style={{ width: `${confirmedShare}%` }} />
                        <span className="breakdown-unclear" style={{ width: `${unclearShare}%` }} />
                        <span className="breakdown-missing" style={{ width: `${missingShare}%` }} />
                      </div>
                      <div className="analysis-breakdown-legend">
                        <span><i className="breakdown-confirmed" /> Confirmed <strong>{result.confirmed.length}</strong></span>
                        <span><i className="breakdown-unclear" /> Unclear <strong>{result.unclear.length}</strong></span>
                        <span><i className="breakdown-missing" /> Missing <strong>{result.missing.length}</strong></span>
                      </div>
                    </div>
                  </div>

                  <details className="source-request">
                    <summary><span>Review original client request</span><small>{request.length.toLocaleString()} characters</small></summary>
                    <blockquote>{request}</blockquote>
                  </details>

                  <div className="stat-grid">
                    <div className="stat-card confirmed-stat"><span>CONFIRMED</span><strong>{result.confirmed.length}</strong><small>Explicitly stated</small><i aria-hidden="true">✓</i></div>
                    <div className="stat-card unclear-stat"><span>UNCLEAR</span><strong>{result.unclear.length}</strong><small>Needs clarification</small><i aria-hidden="true">?</i></div>
                    <div className="stat-card missing-stat"><span>MISSING</span><strong>{result.missing.length}</strong><small>Not provided yet</small><i aria-hidden="true">!</i></div>
                    <div className="stat-card deliverable-stat"><span>DELIVERABLES</span><strong>{result.deliverables.length}</strong><small>Requested outputs</small><i aria-hidden="true">↗</i></div>
                  </div>

                  <nav className="analysis-anchors" aria-label="Analysis sections">
                    <a href="#analysis-findings">Findings <span>{String(result.confirmed.length + result.unclear.length + result.missing.length).padStart(2, "0")}</span></a>
                    <a href="#analysis-questions">Questions <span>{String(result.questions.length).padStart(2, "0")}</span></a>
                    <a href="#analysis-brief">Brief &amp; checklist <span>{String(result.checklist.length).padStart(2, "0")}</span></a>
                  </nav>

                  <div className="analysis-grid" id="analysis-findings">
                    <article className="result-card findings-card">
                      <header className="card-title">
                        <span className="section-icon confirmed-icon">✓</span>
                        <div><h3>Confirmed details</h3><p>Directly supported by the client’s request</p></div>
                        <span className="card-count">{result.confirmed.length} items</span>
                      </header>
                      <div className="evidence-list">
                        {result.confirmed.length ? result.confirmed.map((item, index) => (
                          <article className="evidence-item" key={`c-${index}`}>
                            <div className="evidence-item-heading"><strong>{item.text}</strong><span>Confirmed</span></div>
                            <blockquote>“{item.quote}”</blockquote>
                            <p>{item.explanation}</p>
                          </article>
                        )) : <p className="empty-state">No fully confirmed requirements identified yet.</p>}
                      </div>
                    </article>
                    <article className="result-card findings-card">
                      <header className="card-title">
                        <span className="section-icon unclear-icon">?</span>
                        <div><h3>Needs clarification</h3><p>Relevant details that could mean more than one thing</p></div>
                        <span className="card-count">{result.unclear.length} items</span>
                      </header>
                      <div className="evidence-list">
                        {result.unclear.length ? result.unclear.map((item, index) => (
                          <article className="evidence-item unclear-item" key={`u-${index}`}>
                            <div className="evidence-item-heading"><strong>{item.text}</strong><span>Clarify</span></div>
                            <blockquote>“{item.quote}”</blockquote>
                            <p>{item.explanation}</p>
                          </article>
                        )) : <p className="empty-state">No obvious ambiguous statements identified.</p>}
                      </div>
                    </article>
                  </div>

                  <div className="analysis-grid lower-grid">
                    <article className="result-card">
                      <header className="card-title">
                        <span className="section-icon missing-icon">!</span>
                        <div><h3>Open decisions</h3><p>Information to confirm before work begins</p></div>
                        <span className="card-count">{result.missing.length} items</span>
                      </header>
                      {result.missing.length ? (
                        <div className="missing-list">
                          {result.missing.map((item, index) => (
                            <div className="missing-item" key={`m-${index}`}>
                              <div><strong>{item.field}</strong><p>{item.why_it_matters}</p></div>
                              <span className="to-confirm">{item.status}</span>
                            </div>
                          ))}
                        </div>
                      ) : <p className="empty-state">No major missing fields identified. Review with the client before approval.</p>}
                    </article>
                    <article className="result-card">
                      <header className="card-title">
                        <span className="section-icon deliverables-icon">↗</span>
                        <div><h3>Deliverables &amp; features</h3><p>Requested outputs and capabilities</p></div>
                        <span className="card-count">{result.deliverables.length} items</span>
                      </header>
                      {result.deliverables.length ? (
                        <ul className="deliverable-list">{result.deliverables.map((item, index) => <li key={`d-${index}`}><span>✓</span>{item}</li>)}</ul>
                      ) : <p className="empty-state">No specific deliverables identified. Ask the client what they expect to receive.</p>}
                    </article>
                  </div>

                  <article className="result-card questions-card" id="analysis-questions">
                    <header className="card-title">
                      <span className="section-icon questions-icon">?</span>
                      <div><h3>Questions for the client</h3><p>Resolve open scope before committing to the brief</p></div>
                      <span className="card-count">{result.questions.length} questions</span>
                      <button className="text-button" onClick={() => handleCopy(result.questions.map((question, index) => `${index + 1}. [${question.priority}] ${question.question}`).join("\n"), "Questions")} type="button">Copy questions ↗</button>
                    </header>
                    <div className="question-priority-summary">
                      <span className="priority-high"><strong>{result.questions.filter((item) => item.priority === "High").length}</strong> High priority</span>
                      <span className="priority-medium"><strong>{result.questions.filter((item) => item.priority === "Medium").length}</strong> Medium priority</span>
                      <span className="priority-low"><strong>{result.questions.filter((item) => item.priority === "Low").length}</strong> Low priority</span>
                    </div>
                    {result.questions.length ? result.questions.map((item, index) => (
                      <div className="question-row" key={`q-${index}`}>
                        <span className="question-index">{String(index + 1).padStart(2, "0")}</span>
                        <div className="question-content"><strong>{item.question}</strong><p>{item.reason}</p></div>
                        <span className={`priority priority-${item.priority.toLowerCase()}`}>{item.priority}</span>
                      </div>
                    )) : <p className="empty-state">No follow-up questions generated. Review with the client before approval.</p>}
                  </article>

                  <article className="result-card brief-card" id="analysis-brief">
                    <header className="brief-heading">
                      <div className="card-title">
                        <span className="section-icon brief-icon">▤</span>
                        <div><h3>Project brief &amp; action plan</h3><p>Editable draft based only on confirmed details</p></div>
                      </div>
                      <button className="outline-button" onClick={() => handleCopy(`${result.project_title}\n\n${brief}`, "Editable brief")} type="button">▣ <span>Copy brief</span></button>
                    </header>
                    <label className="brief-editor-label" htmlFor="brief-editor">PROJECT BRIEF</label>
                    <textarea id="brief-editor" className="brief-editor" value={brief} onChange={(event) => setBrief(event.target.value)} aria-label="Editable project brief" />
                    <div className="checklist-heading">
                      <div><h3>Delivery checklist</h3><p>{completedCount} of {result.checklist.length} completed</p></div>
                      <div className="progress-track" role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={result.checklist.length} aria-valuenow={completedCount}>
                        <span style={{ width: `${result.checklist.length ? (completedCount / result.checklist.length) * 100 : 0}%` }} />
                      </div>
                    </div>
                    {result.checklist.length ? result.checklist.map((item, index) => (
                      <label className={`check-row ${checked[index] ? "is-checked" : ""}`} key={`check-${index}`}>
                        <input type="checkbox" checked={!!checked[index]} onChange={(event) => setChecked((current) => ({ ...current, [index]: event.target.checked }))} />
                        <span className="custom-check" /><span>{item}</span>
                      </label>
                    )) : <p className="empty-state">No checklist items generated.</p>}
                  </article>
                  {result.assumptions_to_avoid.length > 0 && (
                    <aside className="guardrail-result">
                      <strong>Keep these assumptions out of the brief</strong>
                      <p>These details were not confirmed by the client.</p>
                      <ul>{result.assumptions_to_avoid.map((item, index) => <li key={`assumption-${index}`}>{item}</li>)}</ul>
                    </aside>
                  )}
                  <p className="disclaimer">AI-generated analysis can be wrong or incomplete. Verify every item with the client before treating the brief as approved.</p>
                </section>
              ) : (
                <section className="empty-analysis"><div className="empty-analysis-art">✳</div><div><span className="workspace-eyebrow">A BETTER STARTING POINT</span><h2>Your next clear project starts here.</h2><p>Once you analyse a request, your confirmed details, questions, and editable project brief will appear here.</p></div><Link to="/dashboard/history">Explore analysis history <span>→</span></Link></section>
              )}
            </section>
          )}
          <footer className="workspace-footer"><span>BriefReady</span><span>Make the brief clear before making the commitment.</span><Link to="/">Back to website ↗</Link></footer>
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
