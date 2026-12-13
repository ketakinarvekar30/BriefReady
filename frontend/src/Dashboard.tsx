import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { supabase } from "./auth/supabase";
import type { ApprovalStatus, ClientAnswer, ProjectAnalysis, ScopeChange } from "./auth/database.types";

type AnalysisResult = ProjectAnalysis;
type HistoryEntry = {
  id: string;
  request: string;
  result: AnalysisResult;
  brief: string;
  answers: ClientAnswer[];
  scopeChanges: ScopeChange[];
  approvalStatus: ApprovalStatus;
  approvalFeedback: string;
  approvalRequirements: Record<string, boolean>;
  approvalUpdatedAt: string | null;
  clientReviewTokenHash: string | null;
  clientReviewExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};
type ProjectRow = {
  id: string;
  original_request: string;
  analysis: AnalysisResult;
  brief: string;
  answers: ClientAnswer[];
  scope_changes: ScopeChange[];
  approval_status: ApprovalStatus;
  approval_feedback: string;
  approval_requirements: Record<string, boolean>;
  approval_updated_at: string | null;
  client_review_token_hash: string | null;
  client_review_expires_at: string | null;
  created_at: string;
  updated_at: string;
};
type DashboardSection = "dashboard" | "new" | "templates" | "insights" | "history" | "settings";
type WorkspaceTemplate = { category: string; icon: string; title: string; description: string; request: string };
type ConnectionState = { status: "idle" | "checking" | "connected" | "unavailable"; message: string };

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const DEMO_EMAIL = (import.meta.env.VITE_DEMO_EMAIL || "").trim().toLowerCase();
const HISTORY_KEY = "briefready.analysis-history";
const INSIGHTS_REFERENCE_TIME = Date.now();
const SAMPLE_REQUEST = "I need a modern website for my bakery. It should have a menu, online ordering and a contact page. Please finish it ASAP. My budget is ₹20,000.";
const REQUEST_TEMPLATES: WorkspaceTemplate[] = [
  { category: "WEB & DIGITAL", icon: "◫", title: "Website project", description: "Scope pages, features, content, and launch expectations.", request: "We need a website for our business. The main goal is to explain our services and help visitors get in touch. We would like it to feel polished and easy to use. We have an existing logo and some photos." },
  { category: "BRAND & CREATIVE", icon: "✳", title: "Brand identity", description: "Clarify the audience, visual direction, and final brand assets.", request: "We need a refreshed brand identity for our growing company. We want it to feel modern and distinctive, and it should work across our website and social channels. We have a few references we can share." },
  { category: "PRODUCT & SOFTWARE", icon: "⌘", title: "Product feature", description: "Define user needs, behavior, edge cases, and success criteria.", request: "We want to add a new feature to our product so customers can manage their projects in one place. It should be simple to use and work well on mobile. We would like to launch it soon." },
];

function dateDaysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

const DEMO_PROJECTS: HistoryEntry[] = [
  {
    id: "d3a00000-0000-4000-8000-000000000001",
    request: "I need a modern website for my bakery. It should have a menu, online ordering and a contact page. Please finish it ASAP. My budget is ₹20,000.",
    result: {
      project_title: "Sunrise Bakery Website",
      project_summary: "A modern bakery website with a menu, online ordering, and a contact page. Budget is ₹20,000; delivery timing and ordering details need clarification.",
      confirmed: [
        { text: "Modern bakery website", quote: "modern website for my bakery", explanation: "The client specified the website type and business." },
        { text: "Menu page or section", quote: "a menu", explanation: "A menu is explicitly requested." },
        { text: "Online ordering", quote: "online ordering", explanation: "Online ordering is explicitly requested." },
        { text: "Contact page", quote: "a contact page", explanation: "A contact page is explicitly requested." },
        { text: "Budget of ₹20,000", quote: "My budget is ₹20,000", explanation: "The client provided a budget." },
      ],
      unclear: [
        { text: "Ordering flow and payment", quote: "online ordering", explanation: "The menu, payment method, and order fulfilment flow are not specified." },
        { text: "Delivery timing", quote: "ASAP", explanation: "“ASAP” does not provide a date or an agreed delivery schedule." },
      ],
      missing: [
        { field: "Target launch date", why_it_matters: "A specific date is needed to plan the work and confirm feasibility.", status: "To be confirmed" },
        { field: "Menu content and product photography", why_it_matters: "The website needs approved product information and images.", status: "To be confirmed" },
      ],
      deliverables: ["Modern bakery website", "Menu page or section", "Online ordering experience", "Contact page"],
      timelines: [],
      contradictions: [],
      milestones: [
        { title: "Confirm scope and content", description: "Approve menu content, images, payment and fulfilment details.", depends_on: [], estimated_effort_days: 2, suggested_day: 2 },
        { title: "Design website", description: "Create the visual direction and page layouts for review.", depends_on: ["Confirm scope and content"], estimated_effort_days: 4, suggested_day: 6 },
        { title: "Build and test", description: "Build the approved pages and ordering flow; test with supplied content.", depends_on: ["Design website"], estimated_effort_days: 7, suggested_day: 13 },
        { title: "Review and launch", description: "Complete client review, resolve agreed issues, and prepare launch.", depends_on: ["Build and test"], estimated_effort_days: 2, suggested_day: 15 },
      ],
      questions: [
        { question: "What date would you like the website to launch?", priority: "High", reason: "“ASAP” is not a specific deadline." },
        { question: "How should customers place and pay for online orders?", priority: "High", reason: "The order and payment flow is not defined." },
        { question: "Will you provide the final menu text and product photos?", priority: "Medium", reason: "Content and imagery have not been confirmed." },
      ],
      editable_brief: "Create a modern website for the bakery with a menu, online ordering, and a contact page. The confirmed budget is ₹20,000.\n\nLaunch date: To be confirmed.\nOrdering and payment flow: To be confirmed.\nMenu content and product photography: To be confirmed.",
      checklist: ["Confirm launch date", "Approve menu and product content", "Agree on ordering and payment flow", "Review website before launch"],
      assumptions_to_avoid: ["Do not assume the online payment provider.", "Do not treat “ASAP” as a confirmed launch date.", "Do not assume product photography is included."],
    },
    brief: "Create a modern website for the bakery with a menu, online ordering, and a contact page. The confirmed budget is ₹20,000.\n\nLaunch date: To be confirmed.\nOrdering and payment flow: To be confirmed.\nMenu content and product photography: To be confirmed.",
    answers: [],
    scopeChanges: [],
    approvalStatus: "awaiting_client",
    approvalFeedback: "",
    approvalRequirements: {},
    approvalUpdatedAt: null,
    clientReviewTokenHash: null,
    clientReviewExpiresAt: null,
    createdAt: dateDaysAgo(1),
    updatedAt: dateDaysAgo(1),
  },
  {
    id: "d3a00000-0000-4000-8000-000000000002",
    request: "We need a refreshed brand identity for our coffee shop. Please create a new logo, a colour palette, and social media templates. We want to launch the new look in six weeks.",
    result: {
      project_title: "Harbour Coffee Brand Refresh",
      project_summary: "A refreshed coffee shop identity with a new logo, colour palette, and social media templates, planned for launch in six weeks.",
      confirmed: [
        { text: "Refreshed brand identity", quote: "refreshed brand identity", explanation: "The client directly stated the project." },
        { text: "New logo", quote: "a new logo", explanation: "A new logo is explicitly requested." },
        { text: "Colour palette", quote: "a colour palette", explanation: "A colour palette is explicitly requested." },
        { text: "Social media templates", quote: "social media templates", explanation: "Templates are explicitly requested." },
        { text: "Six-week launch target", quote: "launch the new look in six weeks", explanation: "The client gave a target timeframe." },
      ],
      unclear: [
        { text: "Number and formats of social templates", quote: "social media templates", explanation: "The platforms, quantity, and file formats are not defined." },
      ],
      missing: [
        { field: "Existing brand assets", why_it_matters: "Current assets and usage constraints affect the redesign.", status: "To be confirmed" },
      ],
      deliverables: ["New logo", "Colour palette", "Social media templates"],
      timelines: ["Launch target: six weeks"],
      contradictions: [],
      milestones: [
        { title: "Audit current brand", description: "Collect existing assets and agree on the creative direction.", depends_on: [], estimated_effort_days: 2, suggested_day: 2 },
        { title: "Create identity concepts", description: "Develop logo and colour palette concepts for review.", depends_on: ["Audit current brand"], estimated_effort_days: 5, suggested_day: 7 },
        { title: "Build social templates", description: "Produce the agreed templates using the approved identity.", depends_on: ["Create identity concepts"], estimated_effort_days: 4, suggested_day: 11 },
        { title: "Review and handoff", description: "Review final assets and prepare delivery.", depends_on: ["Build social templates"], estimated_effort_days: 2, suggested_day: 13 },
      ],
      questions: [
        { question: "Which social platforms and how many templates do you need?", priority: "High", reason: "The required template scope is unclear." },
        { question: "Can you share your current logo and brand assets?", priority: "Medium", reason: "Existing assets have not been provided." },
      ],
      editable_brief: "Refresh the coffee shop's brand identity with a new logo, colour palette, and social media templates. The target launch is in six weeks.\n\nSocial platforms and number of templates: To be confirmed.\nExisting brand assets: To be confirmed.",
      checklist: ["Review existing brand assets", "Approve logo direction", "Confirm social platforms and formats"],
      assumptions_to_avoid: ["Do not assume a specific number of social templates."],
    },
    brief: "Refresh the coffee shop's brand identity with a new logo, colour palette, and social media templates. The target launch is in six weeks.\n\nSocial platforms and number of templates: To be confirmed.\nExisting brand assets: To be confirmed.",
    answers: [
      { question: "Which social platforms and how many templates do you need?", answer: "Instagram, with three square post templates and three story templates.", createdAt: dateDaysAgo(1) },
    ],
    scopeChanges: [
      { id: "d3a00000-0000-4000-8000-000000000102", description: "Client confirmed six Instagram templates: three posts and three stories.", createdAt: dateDaysAgo(1) },
    ],
    approvalStatus: "approved",
    approvalFeedback: "Logo direction and deliverable list approved for the demo.",
    approvalRequirements: { "0": true, "1": true, "2": true, "3": true, "4": true },
    approvalUpdatedAt: dateDaysAgo(1),
    clientReviewTokenHash: null,
    clientReviewExpiresAt: null,
    createdAt: dateDaysAgo(4),
    updatedAt: dateDaysAgo(1),
  },
  {
    id: "d3a00000-0000-4000-8000-000000000003",
    request: "We want a simple mobile app for our neighbourhood book club. Members should be able to see upcoming meetings and RSVP. We hope to run a pilot in six weeks.",
    result: {
      project_title: "Neighbourhood Book Club App",
      project_summary: "A simple mobile app for viewing book club meetings and RSVPing, with a pilot target in six weeks.",
      confirmed: [
        { text: "Mobile app for a book club", quote: "mobile app for our neighbourhood book club", explanation: "The client specified the platform and audience." },
        { text: "View upcoming meetings", quote: "see upcoming meetings", explanation: "Meeting listings are explicitly requested." },
        { text: "RSVP to meetings", quote: "RSVP", explanation: "RSVP functionality is explicitly requested." },
        { text: "Pilot in six weeks", quote: "run a pilot in six weeks", explanation: "A pilot timeframe is explicitly stated." },
      ],
      unclear: [
        { text: "Member account requirements", quote: "Members should be able to", explanation: "The sign-in and membership verification approach is unspecified." },
      ],
      missing: [
        { field: "Supported mobile platforms", why_it_matters: "Platform choice affects the build and pilot audience.", status: "To be confirmed" },
        { field: "Meeting details and RSVP limits", why_it_matters: "The required meeting information and RSVP behaviour need definition.", status: "To be confirmed" },
      ],
      deliverables: ["Mobile app", "Upcoming meeting list", "Meeting RSVP flow"],
      timelines: ["Pilot target: six weeks"],
      contradictions: [],
      milestones: [
        { title: "Define pilot requirements", description: "Confirm platforms, meeting information, and RSVP rules.", depends_on: [], estimated_effort_days: 2, suggested_day: 2 },
        { title: "Design member experience", description: "Draft the meeting list and RSVP flow for review.", depends_on: ["Define pilot requirements"], estimated_effort_days: 3, suggested_day: 5 },
        { title: "Build pilot app", description: "Implement the agreed meeting and RSVP features.", depends_on: ["Design member experience"], estimated_effort_days: 8, suggested_day: 13 },
        { title: "Test with book club", description: "Run the pilot review and gather member feedback.", depends_on: ["Build pilot app"], estimated_effort_days: 3, suggested_day: 16 },
      ],
      questions: [
        { question: "Should the pilot support iOS, Android, or both?", priority: "High", reason: "Supported platforms are not specified." },
        { question: "What information should each meeting show, and can attendance be capped?", priority: "Medium", reason: "Meeting details and RSVP limits are unclear." },
      ],
      editable_brief: "Create a simple mobile app for the neighbourhood book club. Members can view upcoming meetings and RSVP. The pilot target is six weeks.\n\nSupported platforms: To be confirmed.\nMeeting details and RSVP limits: To be confirmed.",
      checklist: ["Confirm supported platforms", "Define meeting information", "Agree on RSVP rules", "Prepare pilot test"],
      assumptions_to_avoid: ["Do not assume both iOS and Android are in scope."],
    },
    brief: "Create a simple mobile app for the neighbourhood book club. Members can view upcoming meetings and RSVP. The pilot target is six weeks.\n\nSupported platforms: To be confirmed.\nMeeting details and RSVP limits: To be confirmed.",
    answers: [],
    scopeChanges: [],
    approvalStatus: "draft",
    approvalFeedback: "",
    approvalRequirements: {},
    approvalUpdatedAt: null,
    clientReviewTokenHash: null,
    clientReviewExpiresAt: null,
    createdAt: dateDaysAgo(8),
    updatedAt: dateDaysAgo(8),
  },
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

function projectFromRow(row: ProjectRow): HistoryEntry {
  return {
    id: row.id,
    request: row.original_request,
    result: row.analysis,
    brief: row.brief,
    answers: row.answers ?? [],
    scopeChanges: row.scope_changes ?? [],
    approvalStatus: row.approval_status ?? "draft",
    approvalFeedback: row.approval_feedback ?? "",
    approvalRequirements: row.approval_requirements ?? {},
    approvalUpdatedAt: row.approval_updated_at ?? null,
    clientReviewTokenHash: row.client_review_token_hash ?? null,
    clientReviewExpiresAt: row.client_review_expires_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function projectToRow(entry: HistoryEntry, userId: string): ProjectRow & { user_id: string; title: string } {
  return {
    id: entry.id,
    user_id: userId,
    title: entry.result.project_title,
    original_request: entry.request,
    analysis: entry.result,
    brief: entry.brief,
    answers: entry.answers,
    scope_changes: entry.scopeChanges,
    approval_status: entry.approvalStatus,
    approval_feedback: entry.approvalFeedback,
    approval_requirements: entry.approvalRequirements,
    approval_updated_at: entry.approvalUpdatedAt,
    client_review_token_hash: entry.clientReviewTokenHash,
    client_review_expires_at: entry.clientReviewExpiresAt,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  };
}

const ANSWERS_MARKER = "\n\nClient-confirmed answers:";
const ANALYSIS_LANGUAGES = ["English", "Hindi", "Spanish", "French", "German", "Portuguese", "Japanese", "Arabic"] as const;

function briefWithAnswers(brief: string, answers: ClientAnswer[]) {
  const baseBrief = brief.split(ANSWERS_MARKER)[0].trimEnd();
  if (!answers.length) return baseBrief;
  return `${baseBrief}${ANSWERS_MARKER}\n${answers.map(({ question, answer }) => `- ${question}: ${answer}`).join("\n")}`;
}

function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const demoMode = Boolean(DEMO_EMAIL && user?.email?.trim().toLowerCase() === DEMO_EMAIL);
  const requestField = useRef<HTMLTextAreaElement>(null);
  const noticeTimeout = useRef<number | null>(null);
  const historyKey = `${HISTORY_KEY}:${user?.id ?? "signed-out"}`;
  const [request, setRequest] = useState(() => demoMode ? DEMO_PROJECTS[0].request : "");
  const [analysisLanguage, setAnalysisLanguage] = useState("English");
  const [result, setResult] = useState<AnalysisResult | null>(() => demoMode ? DEMO_PROJECTS[0].result : null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [brief, setBrief] = useState(() => demoMode ? DEMO_PROJECTS[0].brief : "");
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [history, setHistory] = useState<HistoryEntry[]>(() => demoMode ? DEMO_PROJECTS : []);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => demoMode ? DEMO_PROJECTS[0].id : null);
  const [answers, setAnswers] = useState<ClientAnswer[]>(() => demoMode ? DEMO_PROJECTS[0].answers : []);
  const [answerDrafts, setAnswerDrafts] = useState<Record<number, string>>({});
  const [scopeChanges, setScopeChanges] = useState<ScopeChange[]>(() => demoMode ? DEMO_PROJECTS[0].scopeChanges : []);
  const [scopeDraft, setScopeDraft] = useState("");
  const [scopeComparisonRequest, setScopeComparisonRequest] = useState("");
  const [scopeComparison, setScopeComparison] = useState<{ additional_scope: string[]; already_agreed: string[]; unclear_changes: string[] } | null>(null);
  const [scopeComparisonLoading, setScopeComparisonLoading] = useState(false);
  const [scopeAnswerFlags, setScopeAnswerFlags] = useState<Record<number, boolean>>({});
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);
  const [clientReviewLink, setClientReviewLink] = useState("");
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>({ status: "idle", message: "" });
  const [signOutError, setSignOutError] = useState("");
  const [insightsRange, setInsightsRange] = useState<"30" | "90" | "all">("30");
  const [insightFocus, setInsightFocus] = useState<"all" | "conflicts" | "scope" | "questions">("all");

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
  const answeredQuestionCount = result?.questions.filter(
    (question) => answers.some((answer) => answer.question === question.question),
  ).length ?? 0;
  const clarificationProgress = result?.questions.length
    ? answeredQuestionCount / result.questions.length * 100
    : 0;
  const insightsProjects = useMemo(() => {
    if (insightsRange === "all") return history;
    const cutoff = INSIGHTS_REFERENCE_TIME - Number(insightsRange) * 24 * 60 * 60 * 1000;
    return history.filter((entry) => new Date(entry.createdAt).getTime() >= cutoff);
  }, [history, insightsRange]);
  const insights = useMemo(() => insightsProjects.reduce(
    (totals, entry) => ({
      confirmed: totals.confirmed + entry.result.confirmed.length,
      unclear: totals.unclear + entry.result.unclear.length,
      missing: totals.missing + entry.result.missing.length,
      deliverables: totals.deliverables + entry.result.deliverables.length,
    }),
    { confirmed: 0, unclear: 0, missing: 0, deliverables: 0 },
  ), [insightsProjects]);
  const commonMissing = useMemo(() => {
    const counts = new Map<string, number>();
    insightsProjects.forEach((entry) => entry.result.missing.forEach((item) => {
      const field = item.field.trim();
      if (field) counts.set(field, (counts.get(field) ?? 0) + 1);
    }));
    return [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 5);
  }, [insightsProjects]);
  const commonUnclearTerms = useMemo(() => {
    const counts = new Map<string, number>();
    insightsProjects.forEach((entry) => entry.result.unclear.forEach((item) => {
      const term = item.text.trim();
      if (term) counts.set(term, (counts.get(term) ?? 0) + 1);
    }));
    return [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 5);
  }, [insightsProjects]);
  const requirementBreakdown = useMemo(() => {
    return insightsProjects.slice(0, 5).map((entry) => ({
      category: entry.result.project_title,
      confirmed: entry.result.confirmed.length,
      unclear: entry.result.unclear.length,
      missing: entry.result.missing.length,
    }));
  }, [insightsProjects]);
  const confidenceSummary = useMemo(() => {
    const scores = insightsProjects.flatMap((entry) => [
      ...entry.result.confirmed.map((item) => item.confidence),
      ...entry.result.unclear.map((item) => item.confidence),
      ...entry.result.missing.map((item) => item.confidence),
    ]).filter((score): score is number => typeof score === "number" && Number.isFinite(score));
    return {
      average: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
      low: scores.filter((score) => score < 65).length,
      total: scores.length,
    };
  }, [insightsProjects]);
  const insightHighlights = useMemo(() => insightsProjects.flatMap((entry) => {
    const highlights: { kind: "conflicts" | "scope" | "questions"; icon: string; tone: string; title: string; description: string }[] = [];
    if (entry.result.contradictions?.length) {
      highlights.push({ kind: "conflicts", icon: "!", tone: "rose", title: "Contradiction detected", description: `${entry.result.project_title}: ${entry.result.contradictions[0].description}` });
    }
    if (entry.scopeChanges.length) {
      highlights.push({ kind: "scope", icon: "↗", tone: "amber", title: "Scope change tracked", description: `${entry.result.project_title}: ${entry.scopeChanges.length} scope update${entry.scopeChanges.length === 1 ? "" : "s"} recorded.` });
    }
    if (entry.result.questions.some((question) => !entry.answers.some((answer) => answer.question === question.question))) {
      highlights.push({ kind: "questions", icon: "✦", tone: "purple", title: "Clarification needed", description: `${entry.result.project_title}: open questions remain for client review.` });
    }
    return highlights.map((highlight) => ({ ...highlight, entry }));
  }), [insightsProjects]);
  const visibleInsightHighlights = useMemo(
    () => insightHighlights.filter((item) => insightFocus === "all" || item.kind === insightFocus).slice(0, 5),
    [insightFocus, insightHighlights],
  );
  const categoryMax = Math.max(1, ...requirementBreakdown.flatMap((item) => [item.confirmed, item.unclear, item.missing]));

  useEffect(() => {
    let active = true;

    async function loadWorkspace() {
      if (!supabase || !user?.id) {
        if (active) {
          setError("Supabase is not configured. Project storage is unavailable.");
          setWorkspaceLoading(false);
        }
        return;
      }

      const { data, error: loadError } = await supabase
        .from("projects")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      if (loadError) throw loadError;
      const cloudProjects = (data ?? []) as ProjectRow[];
      if (demoMode) {
        const cloudEntries = cloudProjects.map(projectFromRow);
        const cloudIds = new Set(cloudEntries.map((entry) => entry.id));
        const missingSamples = DEMO_PROJECTS.filter((entry) => !cloudIds.has(entry.id));
        if (missingSamples.length) {
          const { error: seedError } = await supabase
            .from("projects")
            .upsert(missingSamples.map((entry) => projectToRow(entry, user.id)));
          if (seedError) throw seedError;
        }
        const merged = [...cloudEntries, ...missingSamples]
          .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
        if (active) {
          setHistory(merged);
          const selected = merged.find((entry) => entry.id === DEMO_PROJECTS[0].id) ?? DEMO_PROJECTS[0];
          setRequest(selected.request);
          setResult(selected.result);
          setBrief(selected.brief);
          setAnswers(selected.answers);
          setScopeChanges(selected.scopeChanges);
          setActiveProjectId(selected.id);
        }
        return;
      }
      if (cloudProjects.length) {
        if (active) setHistory(cloudProjects.map(projectFromRow));
        return;
      }

      const legacy = readHistory(historyKey).map((entry) => ({
        ...entry,
        id: crypto.randomUUID(),
        brief: entry.brief || entry.result.editable_brief,
        answers: entry.answers ?? [],
        scopeChanges: entry.scopeChanges ?? [],
        approvalStatus: entry.approvalStatus ?? "draft",
        approvalFeedback: entry.approvalFeedback ?? "",
        approvalRequirements: entry.approvalRequirements ?? {},
        approvalUpdatedAt: entry.approvalUpdatedAt ?? null,
        clientReviewTokenHash: entry.clientReviewTokenHash ?? null,
        clientReviewExpiresAt: entry.clientReviewExpiresAt ?? null,
        updatedAt: entry.updatedAt || entry.createdAt,
      }));
      if (legacy.length) {
        const { error: migrationError } = await supabase
          .from("projects")
          .upsert(legacy.map((entry) => projectToRow(entry, user.id)));
        if (migrationError) throw migrationError;
        localStorage.removeItem(historyKey);
      }
      if (active) setHistory(legacy);
    }

    void loadWorkspace()
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load cloud projects.");
          setSaveStatus("error");
        }
      })
      .finally(() => {
        if (active) {
          setWorkspaceLoading(false);
          setWorkspaceLoaded(true);
        }
      });

    return () => { active = false; };
  }, [demoMode, historyKey, user?.id]);

  const activeProject = history.find((entry) => entry.id === activeProjectId) ?? null;

  useEffect(() => {
    const client = supabase;
    if (!workspaceLoaded || !activeProject || !user?.id || !client) return;
    const timeout = window.setTimeout(() => {
      setSaveStatus("saving");
      void client
        .from("projects")
        .upsert(projectToRow(activeProject, user.id))
        .then(({ error: saveError }) => {
          if (saveError) {
            setSaveStatus("error");
            setError(`Could not save this project to the cloud: ${saveError.message}`);
            return;
          }
          setSaveStatus("saved");
        });
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [activeProject, user?.id, workspaceLoaded]);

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
    if (!supabase || !user?.id) {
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
        body: JSON.stringify({ request: request.trim(), language: analysisLanguage }),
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
      const createdAt = new Date().toISOString();
      const entry: HistoryEntry = {
        id: crypto.randomUUID(),
        request: request.trim(),
        result: data,
        brief: data.editable_brief,
        answers: [],
        scopeChanges: [],
        approvalStatus: "draft",
        approvalFeedback: "",
        approvalRequirements: {},
        approvalUpdatedAt: null,
        clientReviewTokenHash: null,
        clientReviewExpiresAt: null,
        createdAt,
        updatedAt: createdAt,
      };
      const { error: saveError } = await supabase
        .from("projects")
        .upsert(projectToRow(entry, user.id));
      if (saveError) throw new Error(`Analysis completed, but the project could not be saved to the cloud: ${saveError.message}`);
      setResult(data);
      setBrief(data.editable_brief);
      setAnswers([]);
      setAnswerDrafts({});
      setScopeChanges([]);
      setScopeAnswerFlags({});
      setActiveProjectId(entry.id);
      setHistory((previous) => [entry, ...previous]);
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
    if (demoMode) return;
    if (!history.length || !supabase || !user?.id) return;
    if (!window.confirm("Delete all saved projects from your cloud workspace? This cannot be undone.")) return;
    void supabase.from("projects").delete().eq("user_id", user.id).then(({ error: deleteError }) => {
      if (deleteError) {
        setError(`Could not delete cloud projects: ${deleteError.message}`);
        return;
      }
      setHistory([]);
      setActiveProjectId(null);
      setResult(null);
      setSaveStatus("saved");
    });
  }

  function loadHistoryEntry(entry: HistoryEntry) {
    setClientReviewLink("");
    setRequest(entry.request);
    setResult(entry.result);
    setBrief(entry.brief || entry.result.editable_brief);
    setAnswers(entry.answers ?? []);
    setScopeChanges(entry.scopeChanges ?? []);
    setAnswerDrafts({});
    setScopeAnswerFlags({});
    setActiveProjectId(entry.id);
    setChecked({});
    setError("");
    navigate("/dashboard");
  }

  function beginNewAnalysis() {
    setClientReviewLink("");
    setResult(null);
    setBrief("");
    setRequest("");
    setAnswers([]);
    setAnswerDrafts({});
    setScopeChanges([]);
    setScopeDraft("");
    setScopeAnswerFlags({});
    setActiveProjectId(null);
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

  function updateActiveProject(patch: Partial<HistoryEntry>) {
    if (!activeProjectId) return;
    setHistory((current) => {
      const updatedProject = current.find((entry) => entry.id === activeProjectId);
      if (!updatedProject) return current;
      const updated = { ...updatedProject, ...patch, updatedAt: new Date().toISOString() };
      return [updated, ...current.filter((entry) => entry.id !== activeProjectId)];
    });
  }

  function saveClientAnswer(index: number, question: string) {
    const answer = (answerDrafts[index] ?? "").trim();
    if (!answer) return;
    const nextAnswers = [
      ...answers.filter((item) => item.question !== question),
      { question, answer, createdAt: new Date().toISOString() },
    ];
    const nextScopeChanges = scopeAnswerFlags[index]
      ? [...scopeChanges, {
        id: crypto.randomUUID(),
        description: `Client-confirmed scope change — ${question}: ${answer}`,
        createdAt: new Date().toISOString(),
      }]
      : scopeChanges;
    setAnswers(nextAnswers);
    setScopeChanges(nextScopeChanges);
    setBrief((current) => briefWithAnswers(current, nextAnswers));
    setAnswerDrafts((current) => ({ ...current, [index]: "" }));
    setScopeAnswerFlags((current) => ({ ...current, [index]: false }));
    updateActiveProject({ answers: nextAnswers, scopeChanges: nextScopeChanges, brief: briefWithAnswers(brief, nextAnswers) });
  }

  function addScopeChange() {
    const description = scopeDraft.trim();
    if (!description) return;
    const nextChanges = [...scopeChanges, {
      id: crypto.randomUUID(),
      description,
      createdAt: new Date().toISOString(),
    }];
    setScopeChanges(nextChanges);
    setScopeDraft("");
    updateActiveProject({ scopeChanges: nextChanges });
  }

  async function compareScope() {
    if (!activeProject || !scopeComparisonRequest.trim() || !supabase) return;
    setScopeComparisonLoading(true);
    setError("");
    try {
      const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!currentSession?.access_token) throw new Error("Sign in again before comparing scope.");
      const response = await fetch(`${API_BASE_URL}/api/scope-check`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${currentSession.access_token}`,
        },
        body: JSON.stringify({
          original_request: activeProject.request,
          new_request: scopeComparisonRequest.trim(),
        }),
      });
      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = payload && typeof payload === "object" && "detail" in payload ? String(payload.detail) : "";
        throw new Error(detail || `Scope comparison failed (${response.status}).`);
      }
      if (!payload || typeof payload !== "object" || !("additional_scope" in payload) || !Array.isArray(payload.additional_scope) || !("already_agreed" in payload) || !Array.isArray(payload.already_agreed) || !("unclear_changes" in payload) || !Array.isArray(payload.unclear_changes)) {
        throw new Error("The backend returned an unexpected scope comparison.");
      }
      const comparison = {
        additional_scope: payload.additional_scope.map(String),
        already_agreed: payload.already_agreed.map(String),
        unclear_changes: payload.unclear_changes.map(String),
      };
      setScopeComparison(comparison);
      if (comparison.additional_scope.length) {
        const additions = comparison.additional_scope.map((description) => ({
          id: crypto.randomUUID(),
          description: `Potential additional scope: ${description}`,
          createdAt: new Date().toISOString(),
        }));
        const nextChanges = [...scopeChanges, ...additions];
        setScopeChanges(nextChanges);
        updateActiveProject({ scopeChanges: nextChanges });
      }
    } catch (comparisonError) {
      setError(comparisonError instanceof Error ? comparisonError.message : "Could not compare the request with the original scope.");
    } finally {
      setScopeComparisonLoading(false);
    }
  }

  function updateApproval(status: ApprovalStatus) {
    if (!activeProjectId) return;
    updateActiveProject({
      approvalStatus: status,
      approvalUpdatedAt: new Date().toISOString(),
      approvalFeedback: status === "changes_requested" && !activeProject?.approvalFeedback
        ? "Add client-requested changes in the feedback box."
        : activeProject?.approvalFeedback ?? "",
    });
  }

  async function createClientReviewLink() {
    if (!activeProject || !activeProjectId || !user?.id || !supabase) return;
    setError("");
    setClientReviewLink("");
    try {
      const randomBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = btoa(String.fromCharCode(...randomBytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, "");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const tokenHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const updatedAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const { error: saveError } = await supabase
        .from("projects")
        .update({
          client_review_token_hash: tokenHash,
          client_review_expires_at: expiresAt,
          approval_status: "awaiting_client",
          approval_updated_at: updatedAt,
          updated_at: updatedAt,
        })
        .eq("id", activeProjectId)
        .eq("user_id", user.id);
      if (saveError) throw saveError;
      const updatedProject = {
        ...activeProject,
        clientReviewTokenHash: tokenHash,
        clientReviewExpiresAt: expiresAt,
        approvalStatus: "awaiting_client" as const,
        approvalUpdatedAt: updatedAt,
        updatedAt,
      };
      setHistory((current) => current.map((entry) => entry.id === activeProjectId ? updatedProject : entry));
      const reviewUrl = `${window.location.origin}/review/${token}`;
      setClientReviewLink(reviewUrl);
      try {
        await navigator.clipboard.writeText(reviewUrl);
        setNotice("Client review link copied. Anyone with the link can review this brief for 30 days.");
      } catch {
        setNotice("Review link created. Copy it from the field below; it expires in 30 days.");
      }
      if (noticeTimeout.current !== null) window.clearTimeout(noticeTimeout.current);
      noticeTimeout.current = window.setTimeout(() => setNotice(""), 5000);
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Could not create or copy the client review link.");
    }
  }

  async function downloadBrief(fileFormat: "pdf" | "docx") {
    if (!result || !supabase) return;
    setExporting(fileFormat);
    setError("");
    try {
      const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!currentSession?.access_token) throw new Error("Sign in again before exporting this brief.");
      const requestExport = (accessToken: string) => fetch(`${API_BASE_URL}/api/export/${fileFormat}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          project_title: result.project_title,
          brief,
          confirmed_requirements: [
            ...result.confirmed.map((item) => item.text),
            ...answers.map((item) => `${item.question}: ${item.answer}`),
          ],
          deliverables: result.deliverables,
          timelines: result.timelines ?? [],
          milestones: (result.milestones ?? []).map((item) => `${item.title}: ${item.description} (${item.estimated_effort_days} work days estimated; suggested by day ${item.suggested_day})`),
          unresolved_questions: [
            ...result.questions
              .filter((item) => !answers.some((answer) => answer.question === item.question))
              .map((item) => `[${item.priority}] ${item.question}`),
            ...result.missing.map((item) => `${item.field}: ${item.why_it_matters}`),
          ],
          scope_changes: scopeChanges.map((item) => item.description),
        }),
      });
      let response = await requestExport(currentSession.access_token);
      if (response.status === 401) {
        const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) throw refreshError;
        if (!refreshedSession?.access_token) throw new Error("Your session has expired. Sign in again before exporting.");
        response = await requestExport(refreshedSession.access_token);
      }
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => ({}));
        const detail = payload && typeof payload === "object" && "detail" in payload ? String(payload.detail) : "";
        throw new Error(detail || `Export failed (${response.status}).`);
      }
      const file = await response.blob();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${result.project_title.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "project-brief"}.${fileFormat}`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Could not export the project brief.");
    } finally {
      setExporting(null);
    }
  }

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
          <div className="topbar-profile"><span className="workspace-online" /> AI-powered workspace {demoMode && <span className="demo-mode-indicator">DEMO MODE</span>} <button className="profile-avatar" type="button" onClick={signOutFromWorkspace} aria-label="Log out" title="Log out">{user?.email?.[0]?.toUpperCase() || "B"}</button></div>
        </header>

        <main className="workspace-content">
          {demoMode && <div className="demo-mode-banner"><strong>Demo Mode</strong><span>Explore sample projects and try the brief editor. Sample history is protected from bulk deletion.</span></div>}
          {error && <div className="error-banner" role="alert">{error}</div>}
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
            <section className="page-section insights-page insights-dashboard">
              <div className="insights-hero">
                <div className="insights-header">
                  <div className="insights-hero-copy"><span className="workspace-eyebrow">INSIGHTS &amp; ANALYTICS</span><h1>Project Insights</h1><p>Discover trends, recurring gaps, and useful next steps across your project analyses.</p></div>
                  <div className="insights-header-actions">
                    <label className="insights-range"><span aria-hidden="true">▦</span><select aria-label="Insights date range" value={insightsRange} onChange={(event) => setInsightsRange(event.target.value as "30" | "90" | "all")}><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option></select></label>
                    <Link className="button-primary" to="/dashboard/new" onClick={beginNewAnalysis}>＋ New analysis</Link>
                  </div>
                </div>
                <div className="insights-hero-art" aria-hidden="true"><div className="insights-art-orbit"><span className="insights-art-core">✦</span><i /><b /></div><div className="insights-art-caption"><span /> Live workspace signals</div></div>
                <div className="insights-hero-foot"><span><i /> Showing {insightsProjects.length} {insightsProjects.length === 1 ? "project" : "projects"}</span><span>{insightsRange === "all" ? "Across all time" : `Last ${insightsRange} days`}</span></div>
              </div>
              {workspaceLoading ? <div className="history-empty" role="status">Loading project insights…</div> : insightsProjects.length ? <>
                <div className="insight-stat-grid">
                  <article className="insight-stat insight-violet"><span className="insight-stat-icon">▤</span><span className="insight-stat-label">TOTAL PROJECTS</span><strong>{insightsProjects.length}</strong><small>{insightsRange === "all" ? "Across your workspace" : `Created in the last ${insightsRange} days`}</small></article>
                  <article className="insight-stat insight-green"><span className="insight-stat-icon">✓</span><span className="insight-stat-label">CONFIRMED REQUIREMENTS</span><strong>{insights.confirmed}</strong><small>Explicitly supported by client requests</small></article>
                  <article className="insight-stat insight-amber"><span className="insight-stat-icon">?</span><span className="insight-stat-label">UNCLEAR REQUIREMENTS</span><strong>{insights.unclear}</strong><small>Need clarification from the client</small></article>
                  <article className="insight-stat insight-rose"><span className="insight-stat-icon">△</span><span className="insight-stat-label">MISSING REQUIREMENTS</span><strong>{insights.missing}</strong><small>Important details not supplied yet</small></article>
                </div>

                <div className="insights-feature-grid">
                  <article className="insights-panel requirements-chart-panel">
                    <header className="insights-panel-heading"><span className="insights-panel-icon violet-icon">▥</span><div><h2>Requirement breakdown</h2><p>Confirmed, unclear, and missing details per project</p></div><div className="insights-legend"><span><i className="legend-confirmed" />Confirmed</span><span><i className="legend-unclear" />Unclear</span><span><i className="legend-missing" />Missing</span></div></header>
                    <div className="requirement-chart" role="img" aria-label="Requirement counts by saved project">
                      <div className="chart-y-axis"><span>{categoryMax}</span><span>{Math.round(categoryMax * .66)}</span><span>{Math.round(categoryMax * .33)}</span><span>0</span></div>
                      <div className="chart-groups">{requirementBreakdown.map((category) => <div className="chart-group" key={category.category}>
                        <div className="chart-bars">
                          <span className="chart-bar chart-bar-confirmed" style={{ height: `${Math.max(category.confirmed ? 5 : 0, category.confirmed / categoryMax * 100)}%` }} title={`${category.confirmed} confirmed`} />
                          <span className="chart-bar chart-bar-unclear" style={{ height: `${Math.max(category.unclear ? 5 : 0, category.unclear / categoryMax * 100)}%` }} title={`${category.unclear} unclear`} />
                          <span className="chart-bar chart-bar-missing" style={{ height: `${Math.max(category.missing ? 5 : 0, category.missing / categoryMax * 100)}%` }} title={`${category.missing} missing`} />
                        </div><span className="chart-category-label" title={category.category}>{category.category}</span>
                      </div>)}</div>
                    </div>
                  </article>
                  <article className="insights-panel confidence-panel">
                    <header className="insights-panel-heading"><span className="insights-panel-icon purple-icon">✧</span><div><h2>Analysis confidence</h2><p>Average confidence score across classifications</p></div></header>
                    <div className="confidence-dashboard">
                      <div className="confidence-donut" style={{ background: `conic-gradient(#7655e8 ${confidenceSummary.average ?? 0}%, #e9e5f4 0)` }}><div><strong>{confidenceSummary.average === null ? "—" : `${confidenceSummary.average}%`}</strong><span>Average score</span></div></div>
                      <div className="confidence-stats"><div><i className="confidence-dot high-dot" /><span>Requirements scored</span><strong>{confidenceSummary.total}</strong></div><div><i className="confidence-dot low-dot" /><span>Low confidence (&lt;65%)</span><strong>{confidenceSummary.low}</strong></div></div>
                    </div>
                    <div className="confidence-note"><span>✦</span><p>{confidenceSummary.total === 0 ? "No confidence scores are available for this period yet." : confidenceSummary.low ? `${confidenceSummary.low} item${confidenceSummary.low === 1 ? "" : "s"} may benefit from a closer client review.` : "Review AI confidence scores alongside the source brief with your client."}</p></div>
                  </article>
                </div>

                <div className="insights-lower-grid">
                  <article className="insights-panel ranked-insight-panel"><header className="insights-panel-heading"><span className="insights-panel-icon rose-icon">△</span><div><h2>Common missing requirements</h2><p>Most frequent open project details</p></div></header>
                    {commonMissing.length ? <ol className="ranked-insight-list">{commonMissing.map(([term, count], index) => <li key={term}><span className="rank-number">{index + 1}</span><span className="rank-label">{term}</span><strong className="rank-count">{count}</strong></li>)}</ol> : <p className="insights-empty">No missing requirements in this period.</p>}
                  </article>
                  <article className="insights-panel ranked-insight-panel"><header className="insights-panel-heading"><span className="insights-panel-icon amber-icon">?</span><div><h2>Most common unclear terms</h2><p>Topics that regularly need clarification</p></div></header>
                    {commonUnclearTerms.length ? <ol className="ranked-insight-list unclear-ranking">{commonUnclearTerms.map(([term, count], index) => <li key={term}><span className="rank-number">{index + 1}</span><span className="rank-label">{term}</span><strong className="rank-count">{count}</strong></li>)}</ol> : <p className="insights-empty">No unclear requirements in this period.</p>}
                  </article>
                  <article className="insights-panel top-insights-panel"><header className="insights-panel-heading"><span className="insights-panel-icon purple-icon">✦</span><div><h2>Top insights</h2><p>Filter priority items across your projects</p></div></header>
                    <div className="insight-focus-filters" role="group" aria-label="Filter project insights">
                      <button className={insightFocus === "all" ? "active" : ""} type="button" aria-pressed={insightFocus === "all"} onClick={() => setInsightFocus("all")}>All <span>{insightHighlights.length}</span></button>
                      <button className={insightFocus === "conflicts" ? "active" : ""} type="button" aria-pressed={insightFocus === "conflicts"} onClick={() => setInsightFocus("conflicts")}>Conflicts <span>{insightHighlights.filter((item) => item.kind === "conflicts").length}</span></button>
                      <button className={insightFocus === "scope" ? "active" : ""} type="button" aria-pressed={insightFocus === "scope"} onClick={() => setInsightFocus("scope")}>Scope <span>{insightHighlights.filter((item) => item.kind === "scope").length}</span></button>
                      <button className={insightFocus === "questions" ? "active" : ""} type="button" aria-pressed={insightFocus === "questions"} onClick={() => setInsightFocus("questions")}>Questions <span>{insightHighlights.filter((item) => item.kind === "questions").length}</span></button>
                    </div>
                    {visibleInsightHighlights.length ? <div className="top-insight-list">{visibleInsightHighlights.map((item, index) => <button className="top-insight-item" type="button" key={`${item.entry.id}-${item.title}-${index}`} onClick={() => loadHistoryEntry(item.entry)}><span className={`top-insight-icon insight-tone-${item.tone}`}>{item.icon}</span><span><strong>{item.title}</strong><small>{item.description}</small></span><b>›</b></button>)}</div> : <p className="insights-empty">{insightFocus === "all" ? "No high-priority insights found. Keep reviewing project details as they change." : `No ${insightFocus === "conflicts" ? "conflicts" : insightFocus === "scope" ? "scope changes" : "open questions"} found for this period.`}</p>}
                  </article>
                </div>

                <div className="settings-card insight-recent"><div className="settings-card-title"><span className="settings-icon">◷</span><div><h2>Recent projects</h2><p>Open a project to continue its brief or review client feedback.</p></div><Link to="/dashboard/history">View all <span>→</span></Link></div>
                  {insightsProjects.slice(0, 4).map((entry) => <button className="insight-project-row" type="button" key={entry.id} onClick={() => loadHistoryEntry(entry)}><span><strong>{entry.result.project_title}</strong><small>{entry.request}</small></span><span className="insight-project-count">{entry.result.questions.length} questions</span><span className="history-arrow">→</span></button>)}
                </div>
              </> : <div className="history-empty"><span>▥</span><h2>No projects in this date range</h2><p>Choose another time range or run an analysis to start building your insights.</p><Link className="button-primary" to="/dashboard/new" onClick={beginNewAnalysis}>Start an analysis <span>→</span></Link></div>}
            </section>
          ) : section === "history" ? (
            <section className="page-section history-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">YOUR WORKSPACE</span><h1>Project workspace</h1><p>Your analyses and brief updates are securely synced to your account across devices.</p></div><Link className="button-primary" to="/dashboard/new" onClick={beginNewAnalysis}>＋ New analysis</Link></div>
              {workspaceLoading ? <div className="history-empty" role="status">Loading your cloud projects…</div> : history.length ? <div className="history-list">{history.map((entry) => (
                <button className="history-item" type="button" key={entry.id} onClick={() => loadHistoryEntry(entry)}>
                  <span className="history-icon">✳</span><span className="history-copy"><strong>{entry.result.project_title || "Project analysis"}</strong><span>{entry.request}</span></span><span className="history-date">{new Date(entry.updatedAt || entry.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span><span className="history-arrow">→</span>
                </button>
              ))}</div> : <div className="history-empty"><span>◷</span><h2>No analyses yet</h2><p>Your completed analyses will appear here for quick access.</p><Link className="button-primary" to="/dashboard/new">Analyse a request <span>→</span></Link></div>}
            </section>
          ) : section === "settings" ? (
            <section className="page-section settings-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">WORKSPACE PREFERENCES</span><h1>Settings</h1><p>Manage access, check your AI connection, and control the data saved in this browser.</p></div></div>
              <div className="settings-card"><div className="settings-card-title"><span className="settings-icon">◉</span><div><h2>Account</h2><p>Your workspace is secured with Supabase Auth.</p></div><span className="settings-pill">Signed in</span></div><div className="settings-row"><div><strong>{user?.email || "Signed-in user"}</strong><p>Projects are private to your account and synced across devices.</p></div><button className="settings-danger-button" type="button" onClick={signOutFromWorkspace}>Sign out</button></div>{signOutError && <p className="auth-form-error" role="alert">{signOutError}</p>}</div>
              <div className="settings-card"><div className="settings-card-title"><span className="settings-icon">✳</span><div><h2>AI analysis connection</h2><p>Check whether this workspace can reach the FastAPI service.</p></div><button className="settings-small-button" type="button" onClick={checkBackendConnection} disabled={connection.status === "checking"}>{connection.status === "checking" ? "Checking…" : "Test connection"}</button></div><div className="settings-row"><div><strong>API endpoint</strong><p>Analysis requests and health checks use this address.</p></div><code>{API_BASE_URL}</code></div><div className={`connection-feedback connection-${connection.status}`} role={connection.status === "unavailable" ? "alert" : "status"}>{connection.status === "idle" ? "Connection has not been tested yet." : connection.message}</div></div>
              <div className="settings-card"><div className="settings-card-title"><span className="settings-icon">◷</span><div><h2>{demoMode ? "Demo project data" : "Cloud project data"}</h2><p>{demoMode ? "Example projects are protected in the demo workspace." : "Manage the projects saved to your account."}</p></div><span className="settings-count">{history.length}</span></div><div className="settings-row"><div><strong>Export project history</strong><p>Download your cloud projects and analysis records as a JSON file.</p></div><button className="settings-secondary-button" type="button" onClick={exportHistory} disabled={!history.length}>Export JSON</button></div>{demoMode ? <div className="demo-protected-note" role="note">Bulk deletion is disabled in Demo Mode so judges can always explore the sample projects.</div> : <div className="settings-row"><div><strong>Delete all projects</strong><p>This permanently removes projects from your cloud workspace.</p></div><button className="settings-danger-button" type="button" onClick={clearHistory} disabled={!history.length}>Delete projects</button></div>}</div>
              <p className="settings-note">Projects are synced to Supabase Postgres with row-level security. Your Gemini API key remains on the backend.</p>
            </section>
          ) : (
            <section className="page-section analysis-page">
              <div className="workspace-page-heading"><div><span className="workspace-eyebrow">{demoMode ? "EXPLORE THE BRIEFREADY DEMO" : section === "new" ? "START WITH THE DETAILS" : "WELCOME BACK"}</span><h1>{section === "new" ? "New project analysis" : "Let’s make it clear."}</h1><p>{demoMode ? "Review a completed sample analysis, try the editable brief, or explore more saved project examples." : "Turn a client request into a thoughtful brief, with the right questions to move forward."}</p></div>{history.length > 0 && <Link to="/dashboard/history" className="recent-link">{demoMode ? "Explore sample history" : "View history"} <span>→</span></Link>}</div>
              <section className="analysis-entry-card">
                <div className="entry-card-heading"><div><span className="entry-step">01 <i /> NEW ANALYSIS</span><h2>What did your client ask for?</h2><p>Paste a project request, notes, or an early idea. We’ll help you separate what’s known from what still needs a conversation.</p></div><div className="entry-sparkle">✦</div></div>
                <label className="field-label" htmlFor="request">CLIENT REQUEST</label>
                <textarea ref={requestField} id="request" value={request} onChange={(event) => setRequest(event.target.value)} placeholder="Example: I need a modern website for my bakery. It should have..." maxLength={15000} />
                <label className="language-select-label" htmlFor="analysis-language">BRIEF LANGUAGE</label>
                <select id="analysis-language" className="language-select" value={analysisLanguage} onChange={(event) => setAnalysisLanguage(event.target.value)}>
                  {ANALYSIS_LANGUAGES.map((language) => <option key={language} value={language}>{language}</option>)}
                </select>
                <div className="textarea-meta"><span>Rough notes are welcome. Avoid passwords or sensitive personal data.</span><span>{request.length.toLocaleString()}/15,000</span></div>
                <div className="input-actions"><button className="sample-button" onClick={() => { setRequest(SAMPLE_REQUEST); setError(""); }} type="button">↳ Load sample request</button><button className="button-primary analyse-button" onClick={analyseRequest} disabled={loading || request.trim().length < 20} type="button">{loading ? <><span className="spinner" /> Analysing...</> : <>Analyse request <span>→</span></>}</button></div>
                <div className="privacy-note"><span>⌑</span> Your request is sent to the AI provider through the backend for analysis.</div>
              </section>

              {result ? (
                <section className="results-section" aria-live="polite">
                  <header className="results-heading">
                    <div className="results-heading-copy">
                      <span className="analysis-result-kicker"><i /> ANALYSIS COMPLETE <span>· Evidence-led project brief</span></span>
                      <h2>{result.project_title || "Your project analysis"}</h2>
                      <p>{result.project_summary}</p>
                      {activeProject && <span className={`project-save-state project-save-${saveStatus}`} role="status">{saveStatus === "saving" ? "Saving changes…" : saveStatus === "error" ? "Cloud save failed" : demoMode && !workspaceLoaded ? "Sample project ready" : "Saved to cloud"}</span>}
                      <div className="results-heading-meta">
                        <span><i /> {result.confirmed.length} confirmed</span>
                        <span><i /> {result.unclear.length + result.missing.length} open items</span>
                        <span><i /> {Math.max(0, result.questions.length - answers.length)} unanswered questions</span>
                      </div>
                    </div>
                    <div className="results-actions">
                      <button className="outline-button" onClick={() => handleCopy(completeBrief, "Project brief")} type="button">▣ <span>Copy complete brief</span></button>
                      <button className="outline-button" onClick={() => void downloadBrief("pdf")} type="button" disabled={exporting !== null}>{exporting === "pdf" ? "Preparing PDF…" : "Download PDF"}</button>
                      <button className="outline-button" onClick={() => void downloadBrief("docx")} type="button" disabled={exporting !== null}>{exporting === "docx" ? "Preparing DOCX…" : "Download DOCX"}</button>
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
                    <div className="analysis-clarification-progress">
                      <div className="clarification-progress-heading"><span>CLIENT CLARIFICATION</span><strong>{answeredQuestionCount}<small>/{result.questions.length}</small></strong></div>
                      <div className="clarification-progress-track" role="progressbar" aria-label="Client clarification progress" aria-valuemin={0} aria-valuemax={Math.max(1, result.questions.length)} aria-valuenow={answeredQuestionCount}><span style={{ width: `${clarificationProgress}%` }} /></div>
                      <p>{result.questions.length ? `${result.questions.length - answeredQuestionCount} open question${result.questions.length - answeredQuestionCount === 1 ? "" : "s"} still need an answer` : "No clarification questions were generated"}</p>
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
                            <div className="confidence-line"><span>Confidence</span><strong>{item.confidence ?? 75}%</strong><span className="confidence-meter"><i style={{ width: `${item.confidence ?? 75}%` }} /></span><small>{item.confidence_reason || (item.quote ? "Supported by a direct quote in the client request." : "Confidence is estimated from the available request details.")}</small></div>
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
                            <div className="confidence-line"><span>Confidence</span><strong>{item.confidence ?? 60}%</strong><span className="confidence-meter"><i style={{ width: `${item.confidence ?? 60}%` }} /></span><small>{item.confidence_reason || "The wording is ambiguous, so confirm the intended meaning with the client."}</small></div>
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
                              <div><strong>{item.field}</strong><p>{item.why_it_matters}</p><div className="confidence-line"><span>Confidence</span><strong>{item.confidence ?? 65}%</strong><span className="confidence-meter"><i style={{ width: `${item.confidence ?? 65}%` }} /></span><small>{item.confidence_reason || "This important detail was not specified in the request."}</small></div></div>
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
                      <div className="timeline-details">
                        <strong>Timeline details</strong>
                        {result.timelines?.length
                          ? <ul>{result.timelines.map((item, index) => <li key={`t-${index}`}>{item}</li>)}</ul>
                          : <p>No timeline was explicitly stated in the request.</p>}
                      </div>
                    </article>
                  </div>

                  <article className="result-card contradiction-card">
                    <header className="card-title"><span className="section-icon missing-icon">!</span><div><h3>Conflicting instructions</h3><p>These statements appear to disagree; confirm before planning.</p></div><span className="card-count">{result.contradictions?.length ?? 0} conflicts</span></header>
                    {result.contradictions?.length ? result.contradictions.map((conflict, index) => <div className="contradiction-item" key={`contradiction-${index}`}><strong>{conflict.description}</strong><blockquote>“{conflict.first_quote}” <span>↔</span> “{conflict.second_quote}”</blockquote><p>{conflict.explanation}</p><small>Detection confidence: {conflict.confidence}%</small></div>) : <p className="empty-state">No direct contradictions were detected in this request.</p>}
                  </article>

                  <article className="result-card milestone-card">
                    <header className="card-title"><span className="section-icon deliverables-icon">◷</span><div><h3>Suggested project timeline</h3><p>AI planning estimates only—not confirmed deadlines or commitments.</p></div><span className="card-count">{result.milestones?.length ?? 0} milestones</span></header>
                    {result.milestones?.length ? <div className="milestone-list">{result.milestones.map((milestone, index) => <div className="milestone-item" key={`milestone-${index}`}><span className="milestone-number">{String(index + 1).padStart(2, "0")}</span><div><strong>{milestone.title}</strong><p>{milestone.description}</p><small>{milestone.estimated_effort_days} work days estimated · suggested by day {milestone.suggested_day}{milestone.depends_on.length ? ` · after ${milestone.depends_on.join(", ")}` : ""}</small></div></div>)}</div> : <p className="empty-state">No suggested milestones were generated. Use the deliverables and client timeline details to plan with the client.</p>}
                  </article>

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
                    {result.questions.length ? result.questions.map((item, index) => {
                      const savedAnswer = answers.find((answer) => answer.question === item.question);
                      return (
                        <div className="question-workflow" key={`q-${index}`}>
                          <div className="question-row">
                            <span className="question-index">{String(index + 1).padStart(2, "0")}</span>
                            <div className="question-content"><strong>{item.question}</strong><p>{item.reason}</p></div>
                            <span className={`priority priority-${item.priority.toLowerCase()}`}>{item.priority}</span>
                            {savedAnswer && <span className="question-resolved">Answered</span>}
                          </div>
                          <div className="question-answer">
                            <label className="field-label" htmlFor={`answer-${index}`}>CLIENT ANSWER</label>
                            <textarea
                              id={`answer-${index}`}
                              value={answerDrafts[index] ?? savedAnswer?.answer ?? ""}
                              onChange={(event) => setAnswerDrafts((current) => ({ ...current, [index]: event.target.value }))}
                              placeholder="Record the client's confirmed answer…"
                              rows={2}
                            />
                            <div className="answer-actions">
                              <label className="scope-answer-check">
                                <input
                                  type="checkbox"
                                  checked={!!scopeAnswerFlags[index]}
                                  onChange={(event) => setScopeAnswerFlags((current) => ({ ...current, [index]: event.target.checked }))}
                                />
                                This changes the original scope
                              </label>
                              <button className="settings-small-button" type="button" onClick={() => saveClientAnswer(index, item.question)} disabled={!(answerDrafts[index] ?? savedAnswer?.answer ?? "").trim()}>
                                {savedAnswer ? "Update answer" : "Save answer"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }) : <p className="empty-state">No follow-up questions generated. Review with the client before approval.</p>}
                  </article>

                  <article className="result-card scope-card">
                    <header className="card-title">
                      <span className="section-icon questions-icon">↗</span>
                      <div><h3>Scope change log</h3><p>Track additions or changes from the original client agreement</p></div>
                      <span className="card-count">{scopeChanges.length} updates</span>
                    </header>
                    <div className="scope-change-form">
                      <label className="field-label" htmlFor="scope-change">SCOPE UPDATE</label>
                      <textarea id="scope-change" value={scopeDraft} onChange={(event) => setScopeDraft(event.target.value)} placeholder="Describe an agreed addition or change to the original scope…" rows={2} />
                      <button className="settings-small-button" type="button" onClick={addScopeChange} disabled={!scopeDraft.trim()}>Record scope change</button>
                    </div>
                    <div className="scope-compare-form">
                      <label className="field-label" htmlFor="scope-comparison-request">COMPARE A NEW CLIENT REQUEST WITH THE ORIGINAL</label>
                      <textarea id="scope-comparison-request" value={scopeComparisonRequest} onChange={(event) => setScopeComparisonRequest(event.target.value)} placeholder="Paste the new request or change from the client…" rows={3} />
                      <button className="settings-small-button" type="button" onClick={() => void compareScope()} disabled={!activeProject || scopeComparisonLoading || scopeComparisonRequest.trim().length < 10}>{scopeComparisonLoading ? "Comparing…" : "Check for scope creep"}</button>
                    </div>
                    {scopeComparison && <div className="scope-comparison-results" role="status">
                      <strong>Scope comparison</strong>
                      {scopeComparison.additional_scope.length > 0 && <p><b>Potential additional work:</b> {scopeComparison.additional_scope.join("; ")}</p>}
                      {scopeComparison.already_agreed.length > 0 && <p><b>Already agreed:</b> {scopeComparison.already_agreed.join("; ")}</p>}
                      {scopeComparison.unclear_changes.length > 0 && <p><b>Needs review:</b> {scopeComparison.unclear_changes.join("; ")}</p>}
                      {!scopeComparison.additional_scope.length && !scopeComparison.unclear_changes.length && <p>No new scope was identified in this comparison.</p>}
                    </div>}
                    {scopeChanges.length ? (
                      <ul className="scope-change-list">
                        {scopeChanges.map((change) => <li key={change.id}><span>{change.description}</span><small>{new Date(change.createdAt).toLocaleDateString()}</small></li>)}
                      </ul>
                    ) : <p className="empty-state">No scope changes have been recorded.</p>}
                  </article>

                  <article className="result-card approval-card">
                    <header className="card-title"><span className="section-icon brief-icon">✓</span><div><h3>Client approval</h3><p>Record the review decision before work begins.</p></div><span className={`approval-status approval-${activeProject?.approvalStatus ?? "draft"}`}>{(activeProject?.approvalStatus ?? "draft").replace("_", " ")}</span></header>
                    <p className="approval-share-note">Create a private review link so your client can read the brief and approve it or request changes without signing in. Anyone with the link can access this project brief. Links expire after 30 days.</p>
                    <button className="settings-secondary-button" type="button" onClick={() => void createClientReviewLink()} disabled={!activeProject}>{activeProject?.clientReviewTokenHash ? "Create a new review link" : "Create client review link"}</button>
                    {clientReviewLink && <div className="client-review-link-field"><label className="field-label" htmlFor="client-review-link">PRIVATE REVIEW LINK</label><input id="client-review-link" type="url" readOnly value={clientReviewLink} onFocus={(event) => event.currentTarget.select()} /><button className="settings-secondary-button" type="button" onClick={() => void handleCopy(clientReviewLink, "Client review link")}>Copy link</button></div>}
                    <label className="field-label" htmlFor="approval-feedback">CLIENT FEEDBACK / REQUESTED CHANGES</label>
                    <textarea id="approval-feedback" value={activeProject?.approvalFeedback ?? ""} onChange={(event) => updateActiveProject({ approvalFeedback: event.target.value })} placeholder="Record the client's feedback or requested revisions…" rows={3} />
                    <div className="approval-actions">
                      <button className="settings-secondary-button" type="button" onClick={() => updateApproval("awaiting_client")} disabled={!activeProject}>Mark sent for review</button>
                      <button className="settings-small-button" type="button" onClick={() => updateApproval("approved")} disabled={!activeProject}>Record client approval</button>
                      <button className="settings-danger-button" type="button" onClick={() => updateApproval("changes_requested")} disabled={!activeProject}>Record requested changes</button>
                    </div>
                    {activeProject?.approvalUpdatedAt && <small className="approval-updated">Last approval update: {new Date(activeProject.approvalUpdatedAt).toLocaleString()}</small>}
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
                    <textarea id="brief-editor" className="brief-editor" value={brief} onChange={(event) => { setBrief(event.target.value); updateActiveProject({ brief: event.target.value }); }} aria-label="Editable project brief" />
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
