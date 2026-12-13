export type ProjectAnalysis = {
  project_title: string;
  project_summary: string;
  confirmed: { text: string; quote: string; explanation: string; confidence?: number; confidence_reason?: string }[];
  unclear: { text: string; quote: string; explanation: string; confidence?: number; confidence_reason?: string }[];
  missing: { field: string; why_it_matters: string; status: "To be confirmed"; confidence?: number; confidence_reason?: string }[];
  deliverables: string[];
  timelines: string[];
  contradictions?: {
    description: string;
    first_quote: string;
    second_quote: string;
    explanation: string;
    confidence: number;
  }[];
  milestones?: {
    title: string;
    description: string;
    depends_on: string[];
    estimated_effort_days: number;
    suggested_day: number;
  }[];
  questions: { question: string; priority: "High" | "Medium" | "Low"; reason: string }[];
  editable_brief: string;
  checklist: string[];
  assumptions_to_avoid: string[];
};

export type ClientAnswer = { question: string; answer: string; createdAt: string };
export type ScopeChange = { id: string; description: string; createdAt: string };
export type ApprovalStatus = "draft" | "awaiting_client" | "approved" | "changes_requested";
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ProjectRow = {
  id: string;
  user_id: string;
  title: string;
  original_request: string;
  analysis: ProjectAnalysis;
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

type ProjectInsert = Omit<ProjectRow, "id" | "created_at" | "updated_at"> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      projects: {
        Row: ProjectRow;
        Insert: ProjectInsert;
        Update: Partial<ProjectInsert>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      get_project_for_client_review: {
        Args: { p_token: string };
        Returns: Json;
      };
      submit_project_client_review: {
        Args: { p_token: string; p_decision: string; p_feedback?: string; p_requirement_decisions?: Json };
        Returns: boolean;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
