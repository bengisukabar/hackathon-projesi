// better-sqlite3 bağlantısı (singleton) + şema açılışta + JSON yardımcıları + satır eşleyiciler.
// Sadece sunucu tarafında import edilir (API route'ları, agent'lar, seed).
import Database from "better-sqlite3";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import type {
  Assignment, Submission, TraceEvent, ClassAnalysis, CoachFeedback,
  TestResult, CriterionScore, RubricItem, AgentName, TraceKind, TraceStatus,
  SubmissionSource, SubmissionStatus, ApprovalStatus,
} from "./types";

// ---------- Bağlantı (singleton, HMR'de tekrar açılmaz) ----------
const DB_PATH = process.env.DATABASE_PATH || join(process.cwd(), "data", "app.db");
const SCHEMA_PATH = join(process.cwd(), "db", "schema.sql");

const globalForDb = globalThis as unknown as { __dersDb?: Database.Database };

function createDb(): Database.Database {
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const database = new Database(DB_PATH);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(readFileSync(SCHEMA_PATH, "utf8"));
  return database;
}

export const db: Database.Database = globalForDb.__dersDb ?? createDb();
if (process.env.NODE_ENV !== "production") globalForDb.__dersDb = db;

// ---------- JSON yardımcıları ----------
export function toJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

export function fromJson<T>(text: string | null | undefined, fallback: T): T {
  if (text == null) return fallback;
  try {
    const parsed = JSON.parse(text);
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

// ---------- Kullanıcılar ----------
export interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  role: "teacher" | "student";
  display_name: string;
  student_name: string | null;
}

/** Kullanıcıyı kullanıcı adına göre getirir (password_hash dahil; sadece sunucuda kullanılır). */
export function getUserByUsername(username: string): UserRow | undefined {
  return db.prepare("SELECT * FROM users WHERE username = ?").get(username) as UserRow | undefined;
}

// ---------- Satır eşleyiciler (snake_case DB -> camelCase tip) ----------
interface AssignmentRow {
  id: string; title: string; description: string;
  rubric: string; hidden_tests: string; created_at: string;
}

export function rowToAssignment(r: AssignmentRow): Assignment {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    rubric: fromJson<RubricItem[]>(r.rubric, []),
    hiddenTests: r.hidden_tests,
    createdAt: r.created_at,
  };
}

interface SubmissionRow {
  id: string; assignment_id: string; student_name: string;
  source: SubmissionSource; repo_url: string | null; code: string | null;
  status: SubmissionStatus; test_result: string | null; grader_score: number | null;
  breakdown: string | null; error_tags: string; grader_summary: string | null;
  approval_status: ApprovalStatus; final_score: number | null; teacher_note: string | null;
  created_at: string; approved_at: string | null;
}

export function rowToSubmission(r: SubmissionRow): Submission {
  return {
    id: r.id,
    assignmentId: r.assignment_id,
    studentName: r.student_name,
    source: r.source,
    repoUrl: r.repo_url ?? undefined,
    code: r.code ?? undefined,
    status: r.status,
    testResult: r.test_result ? fromJson<TestResult | undefined>(r.test_result, undefined) : undefined,
    graderScore: r.grader_score ?? undefined,
    breakdown: r.breakdown ? fromJson<CriterionScore[] | undefined>(r.breakdown, undefined) : undefined,
    errorTags: fromJson<string[]>(r.error_tags, []),
    graderSummary: r.grader_summary ?? undefined,
    approvalStatus: r.approval_status,
    finalScore: r.final_score ?? undefined,
    teacherNote: r.teacher_note ?? undefined,
    createdAt: r.created_at,
    approvedAt: r.approved_at ?? undefined,
  };
}

interface TraceRow {
  id: number; submission_id: string | null; agent_name: AgentName;
  kind: TraceKind; tool_name: string | null; status: TraceStatus;
  summary: string; input: string | null; output: string | null; created_at: string;
}

export function rowToTrace(r: TraceRow): TraceEvent {
  return {
    id: r.id,
    submissionId: r.submission_id,
    agentName: r.agent_name,
    kind: r.kind,
    toolName: r.tool_name ?? undefined,
    status: r.status,
    summary: r.summary,
    input: r.input ? fromJson<unknown>(r.input, undefined) : undefined,
    output: r.output ? fromJson<unknown>(r.output, undefined) : undefined,
    createdAt: r.created_at,
  };
}

interface ClassAnalysisRow { id: number; assignment_id: string; data: string; created_at: string }

export function rowToAnalysis(r: ClassAnalysisRow): ClassAnalysis {
  return fromJson<ClassAnalysis>(r.data, {
    assignmentId: r.assignment_id,
    updatedAt: r.created_at,
    submissionCount: 0,
    averageScore: 0,
    summary: "",
    clusters: [],
    flags: [],
    nextLesson: null,
  });
}

interface CoachRow { submission_id: string; data: string; created_at: string }

export function rowToCoach(r: CoachRow): CoachFeedback {
  return fromJson<CoachFeedback>(r.data, {
    submissionId: r.submission_id,
    finalScore: 0,
    summary: "",
    strengths: [],
    whyPointsLost: [],
    hints: [],
    practiceTask: { title: "", description: "" },
    createdAt: r.created_at,
  });
}
