
import { useState } from "react";
import "./App.css";

type Finding = {
  text: string;
  reason: string;
};

type Analysis = {
  confirmed: Finding[];
  unclear: Finding[];
  missing: string[];
  deliverables: string[];
  questions: string[];
};

const vagueWords = [
  "modern", "simple", "user-friendly", "asap",
  "soon", "fast", "easy", "attractive", "professional",
];

function analyseRequest(request: string): Analysis {
  const sentences = request
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const confirmed: Finding[] = [];
  const unclear: Finding[] = [];

  sentences.forEach((sentence) => {
    const lower = sentence.toLowerCase();
    const vague = vagueWords.filter((word) => lower.includes(word));

    if (vague.length > 0) {
      unclear.push({
        text: sentence,
        reason: `Contains vague wording: ${vague.join(", ")}`,
      });
    } else {
      confirmed.push({
        text: sentence,
        reason: "Explicitly stated in the original request.",
      });
    }
  });

  const checks = [
    { label: "Project deadline", pattern: /\b(by|before|deadline|due|date|days?|weeks?)\b/i },
    { label: "Budget", pattern: /(\$|₹|€|£|\bbudget\b|\bcost\b|\bprice\b)/i },
    { label: "Target audience", pattern: /\b(for|users?|customers?|audience|clients?)\b/i },
    { label: "Required features", pattern: /\b(feature|function|allow|enable|include|with)\b/i },
    { label: "Project deliverables", pattern: /\b(deliverable|website|app|application|design|report|prototype|document)\b/i },
    { label: "Responsibilities", pattern: /\b(responsible|responsibility|team|client|developer)\b/i },
  ];

  const missing = checks
    .filter((check) => !check.pattern.test(request))
    .map((check) => check.label);

  const deliverables = sentences.filter((sentence) =>
    /\b(build|create|develop|design|deliver|provide|implement|make)\b/i.test(sentence)
  );

  const questions = missing.map((item) => {
    const prompts: Record<string, string> = {
      "Project deadline": "What is the exact project deadline and are there any milestones?",
      Budget: "What is the approved project budget and payment structure?",
      "Target audience": "Who is the intended target audience or end user?",
      "Required features": "Which specific features and functions are essential for the first version?",
      "Project deliverables": "What exact deliverables and file formats are expected?",
      Responsibilities: "Who will be responsible for providing content, feedback, approvals, and other resources?",
    };
    return prompts[item];
  });

  if (unclear.length > 0) {
    questions.unshift(
      "Could you clarify the vague terms in the request and describe exactly what you expect?"
    );
  }

  return { confirmed, unclear, missing, deliverables, questions };
}

function App() {
  const [request, setRequest] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [brief, setBrief] = useState("");
  const [checked, setChecked] = useState<string[]>([]);

  function handleAnalyse() {
    if (!request.trim()) return;
    const result = analyseRequest(request);
    setAnalysis(result);

    setBrief(
      `PROJECT BRIEF\n\nORIGINAL REQUEST\n${request}\n\nCONFIRMED REQUIREMENTS\n${result.confirmed.map((item) => `• ${item.text}`).join("\n") || "To be confirmed"}\n\nUNCLEAR REQUIREMENTS\n${result.unclear.map((item) => `• ${item.text} — ${item.reason}`).join("\n") || "None identified"}\n\nMISSING INFORMATION\n${result.missing.map((item) => `• ${item}: To be confirmed`).join("\n") || "No missing fields identified by the initial checks"}`
    );
    setChecked([]);
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      alert("Copied to clipboard!");
    } catch {
      alert("Copy failed. Please select and copy the text manually.");
    }
  }

  function toggleCheck(item: string) {
    setChecked((previous) =>
      previous.includes(item)
        ? previous.filter((value) => value !== item)
        : [...previous, item]
    );
  }

  return (
    <main className="app">
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-icon">B</span>
          BriefReady
        </a>
        <span className="tag">CLIENT BRIEF ASSISTANT</span>
      </header>

      <section className="hero">
        <div className="eyebrow">LESS CONFUSION. BETTER PROJECTS.</div>
        <h1>Turn vague requests into <span>clear plans.</span></h1>
        <p>
          Paste a client's project request. Identify what's confirmed,
          what's unclear, and what you still need to ask.
        </p>
      </section>

      <section className="workspace">
        <div className="section-heading">
          <div>
            <span className="step">STEP 01</span>
            <h2>Paste the project request</h2>
          </div>
          <span className="small-label">YOUR CLIENT'S WORDS</span>
        </div>

        <textarea
          className="request-input"
          value={request}
          onChange={(event) => setRequest(event.target.value)}
          placeholder={`Example: I need a modern website for my bakery. It should be simple and attractive, with a menu, online ordering and contact page. Please finish it ASAP. My budget is ₹20,000.`}
        />

        <div className="input-footer">
          <span>{request.length} characters</span>
          <button className="primary-button" onClick={handleAnalyse}>
            Analyse request <span>→</span>
          </button>
        </div>
      </section>

      {analysis && (
        <section className="results">
          <div className="results-heading">
            <div>
              <span className="step">STEP 02</span>
              <h2>Your request analysis</h2>
              <p>Review the extracted information before using it.</p>
            </div>
            <span className="review-label">HUMAN REVIEW REQUIRED</span>
          </div>

          <div className="summary-grid">
            <article className="summary-card green">
              <span>CONFIRMED</span>
              <strong>{analysis.confirmed.length}</strong>
              <small>Explicit statements</small>
            </article>
            <article className="summary-card amber">
              <span>UNCLEAR</span>
              <strong>{analysis.unclear.length}</strong>
              <small>Needs clarification</small>
            </article>
            <article className="summary-card rose">
              <span>MISSING</span>
              <strong>{analysis.missing.length}</strong>
              <small>Information gaps</small>
            </article>
          </div>

          <div className="finding-grid">
            <article className="panel">
              <h3><span className="dot green-dot" /> Confirmed requirements</h3>
              {analysis.confirmed.length ? analysis.confirmed.map((item, index) => (
                <div className="finding" key={index}>
                  <p>“{item.text}”</p>
                  <small>{item.reason}</small>
                </div>
              )) : <p className="muted">No confirmed statements identified.</p>}
            </article>

            <article className="panel">
              <h3><span className="dot amber-dot" /> Unclear requirements</h3>
              {analysis.unclear.length ? analysis.unclear.map((item, index) => (
                <div className="finding" key={index}>
                  <p>“{item.text}”</p>
                  <small>{item.reason}</small>
                </div>
              )) : <p className="muted">No vague wording detected by the initial checks.</p>}
            </article>
          </div>

          <article className="panel">
            <h3><span className="dot rose-dot" /> Missing information</h3>
            {analysis.missing.length ? (
              <ul className="missing-list">
                {analysis.missing.map((item) => <li key={item}>{item} — <b>To be confirmed</b></li>)}
              </ul>
            ) : <p className="muted">No missing fields detected by the initial checks.</p>}
          </article>

          <article className="panel">
            <div className="panel-title-row">
              <h3>Deliverables checklist</h3>
              <small>{checked.length}/{analysis.deliverables.length} checked</small>
            </div>
            {analysis.deliverables.length ? analysis.deliverables.map((item) => (
              <label className="check-item" key={item}>
                <input
                  type="checkbox"
                  checked={checked.includes(item)}
                  onChange={() => toggleCheck(item)}
                />
                {item}
              </label>
            )) : <p className="muted">No explicit deliverables detected. To be confirmed with the client.</p>}
          </article>

          <article className="panel">
            <h3>Questions to ask your client</h3>
            {analysis.questions.length ? (
              <ol className="questions">
                {analysis.questions.map((question, index) => <li key={index}>{question}</li>)}
              </ol>
            ) : <p className="muted">No questions generated by the initial checks. Review the brief carefully.</p>}
            <button className="secondary-button" onClick={() => copyText(analysis.questions.join("\n"))}>
              Copy questions
            </button>
          </article>

          <article className="panel editor-panel">
            <div className="panel-title-row">
              <div>
                <span className="step">STEP 03</span>
                <h3>Edit your draft brief</h3>
              </div>
              <span className="review-label">EDITABLE</span>
            </div>
            <textarea
              className="brief-editor"
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
            />
            <button className="primary-button" onClick={() => copyText(brief)}>
              Copy final brief →
            </button>
          </article>

          <p className="disclaimer">
            Initial rule-based analysis only. Always review extracted details.
            The application does not treat assumptions as confirmed facts.
          </p>
        </section>
      )}

      <footer>
        <span className="brand"><span className="brand-icon">B</span> BriefReady</span>
        <span>Built by She._.Builds · CodeAstra India 2026</span>
      </footer>
    </main>
  );
}

export default App;
