import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ApprovalStatus, ProjectAnalysis } from "./auth/database.types";
import { supabase } from "./auth/supabase";

type ReviewData = {
  id: string;
  title: string;
  brief: string;
  analysis: ProjectAnalysis;
  approval_status: ApprovalStatus;
  approval_feedback: string;
  approval_requirements: Record<string, boolean>;
  updated_at: string;
};

function isReviewData(value: unknown): value is ReviewData {
  if (!value || typeof value !== "object") return false;
  const project = value as Record<string, unknown>;
  const analysis = project.analysis;
  return typeof project.id === "string"
    && typeof project.title === "string"
    && typeof project.brief === "string"
    && typeof analysis === "object"
    && analysis !== null
    && "project_summary" in analysis
    && "confirmed" in analysis
    && Array.isArray(analysis.confirmed)
    && "unclear" in analysis
    && Array.isArray(analysis.unclear)
    && "missing" in analysis
    && Array.isArray(analysis.missing)
    && "deliverables" in analysis
    && Array.isArray(analysis.deliverables)
    && typeof project.approval_status === "string"
    && ["draft", "awaiting_client", "approved", "changes_requested"].includes(project.approval_status)
    && typeof project.approval_feedback === "string"
    && typeof project.approval_requirements === "object"
    && project.approval_requirements !== null
    && typeof project.updated_at === "string";
}

function ClientReviewPage() {
  const { token = "" } = useParams();
  const [project, setProject] = useState<ReviewData | null>(null);
  const [feedback, setFeedback] = useState("");
  const [requirementDecisions, setRequirementDecisions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const hasRequirements = Boolean(project?.analysis.confirmed.length);

  useEffect(() => {
    let active = true;
    async function loadReview() {
      if (!supabase || !token) throw new Error("This client review link is invalid or unavailable.");
      const { data, error: loadError } = await supabase.rpc("get_project_for_client_review", { p_token: token });
      if (loadError) throw loadError;
      if (!isReviewData(data)) throw new Error("This review link is invalid, expired, or has been replaced.");
      if (active) {
        setProject(data);
        setFeedback(data.approval_feedback);
        setRequirementDecisions(data.approval_requirements);
      }
    }

    void loadReview()
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load the project for review.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [token]);

  async function submitReview(decision: "approved" | "changes_requested") {
    if (!supabase) {
      setError("Project review is unavailable because Supabase is not configured.");
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const { data, error: submitError } = await supabase.rpc("submit_project_client_review", {
        p_token: token,
        p_decision: decision,
        p_feedback: feedback,
        p_requirement_decisions: requirementDecisions,
      });
      if (submitError) throw submitError;
      if (!data) throw new Error("This review link is invalid or has been replaced.");
      const allRequirementsApproved = project?.analysis.confirmed.every(
        (_item, index) => requirementDecisions[String(index)],
      ) ?? false;
      const nextStatus: ApprovalStatus = decision === "changes_requested"
        ? "changes_requested"
        : allRequirementsApproved ? "approved" : "awaiting_client";
      setProject((current) => current ? {
        ...current,
        approval_status: nextStatus,
        approval_feedback: feedback,
        approval_requirements: requirementDecisions,
        updated_at: new Date().toISOString(),
      } : current);
      setNotice(decision === "changes_requested"
        ? "Thank you. Your requested changes have been sent to the project owner."
        : allRequirementsApproved
          ? "Thank you. All confirmed requirements have been approved."
          : "Your requirement approvals have been saved. The remaining items are still awaiting review.");
    } catch (submitFailure) {
      setError(submitFailure instanceof Error ? submitFailure.message : "Could not submit your review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="client-review-page">
      <header className="client-review-topbar">
        <Link className="workspace-brand client-review-brand" to="/"><span className="workspace-brand-mark">✦</span><span>Brief<span>Ready</span></span></Link>
        <span className="client-review-label">CLIENT REVIEW</span>
      </header>
      <section className="client-review-content">
        {loading ? <p className="history-empty" role="status">Loading the project brief…</p> : error && !project ? (
          <div className="history-empty"><span>!</span><h1>Review link unavailable</h1><p>{error}</p><Link className="button-secondary" to="/">Go to BriefReady</Link></div>
        ) : project ? <>
          <span className="workspace-eyebrow">PROJECT BRIEF FOR REVIEW</span>
          <h1>{project.title}</h1>
          <p className="client-review-summary">{project.analysis.project_summary}</p>
          <div className={`approval-status approval-${project.approval_status}`}>{project.approval_status.replace("_", " ")}</div>
          <article className="result-card client-review-brief">
            <h2>Project brief</h2>
            <pre>{project.brief}</pre>
            <h2>Confirmed requirements</h2>
            {project.analysis.confirmed.length
              ? <ul className="client-requirement-approval">{project.analysis.confirmed.map((item, index) => <li key={`c-${index}`}><label><input type="checkbox" checked={!!requirementDecisions[String(index)]} onChange={(event) => setRequirementDecisions((current) => ({ ...current, [String(index)]: event.target.checked }))} /><span>{item.text}</span></label></li>)}</ul>
              : <p>No confirmed requirements recorded.</p>}
            <h2>Deliverables</h2>
            {project.analysis.deliverables.length
              ? <ul>{project.analysis.deliverables.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p>No deliverables recorded.</p>}
            <h2>Items to clarify</h2>
            {[...project.analysis.unclear.map((item) => item.text), ...project.analysis.missing.map((item) => item.field)].length
              ? <ul>{[...project.analysis.unclear.map((item) => item.text), ...project.analysis.missing.map((item) => item.field)].map((item, index) => <li key={`u-${index}`}>{item}</li>)}</ul>
              : <p>No unresolved items recorded.</p>}
            <h2>Questions for the client</h2>
            {project.analysis.questions.length
              ? <ul>{project.analysis.questions.map((item, index) => <li key={`q-${index}`}>{item.question}</li>)}</ul>
              : <p>No client questions recorded.</p>}
          </article>
          <section className="result-card client-review-response">
            <h2>Your review</h2>
            <label className="field-label" htmlFor="client-review-feedback">COMMENTS OR REQUESTED CHANGES</label>
            <textarea id="client-review-feedback" value={feedback} onChange={(event) => setFeedback(event.target.value)} maxLength={5000} rows={5} placeholder="Share your feedback with the project owner…" />
            {error && <p className="auth-form-error" role="alert">{error}</p>}
            {notice && <p className="auth-form-notice" role="status">{notice}</p>}
            <div className="approval-actions">
              <button className="settings-small-button" type="button" onClick={() => void submitReview("approved")} disabled={submitting || (hasRequirements && !project.analysis.confirmed.some((_item, index) => requirementDecisions[String(index)]))}>{submitting ? "Submitting…" : !hasRequirements || project.analysis.confirmed.every((_item, index) => requirementDecisions[String(index)]) ? "Approve brief" : "Save selected approvals"}</button>
              <button className="settings-danger-button" type="button" onClick={() => void submitReview("changes_requested")} disabled={submitting || !feedback.trim()}>Request changes</button>
            </div>
          </section>
          <p className="client-review-privacy">This link grants access to this project brief. Share it only with the intended reviewer.</p>
        </> : null}
      </section>
    </main>
  );
}

export default ClientReviewPage;
