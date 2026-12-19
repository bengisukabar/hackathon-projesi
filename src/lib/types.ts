// API sözleşmesi — UI (Kişi B) ve backend (Kişi A) bu tiplere göre çalışır.
// Değişiklik gerekirse ikiniz birlikte karar verip bu dosyayı güncelleyin.

// ---------- Kullanıcı / oturum ----------
export type Role = "teacher" | "student";

export interface SessionUser {
  id: string;
  username: string;
  role: Role;
  displayName: string;
  studentName?: string; // yalnızca öğrenci: teslimlerini eşlemek için (submission.studentName)
}

export interface LoginBody {
  username: string;
  password: string;
}

// Kayıt yalnızca öğrenciler içindir; rol her zaman sunucuda "student" atanır.
export interface RegisterBody {
  username: string;
  password: string;
  displayName: string; // Ad Soyad; student_name olarak kullanılır (teslim adıyla birebir)
}

// ---------- Ödev ----------
export interface RubricItem {
  criterion: string;
  max: number;
  description: string;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  rubric: RubricItem[];
  hiddenTests: string; // test_hidden.py içeriği (hoca panelinde görünür)
  createdAt: string; // ISO
}

// ---------- Teslim ----------
export type SubmissionSource = "repo" | "paste";
export type SubmissionStatus = "queued" | "grading" | "graded" | "failed";
export type ApprovalStatus = "pending" | "approved";

export interface FailedTest {
  name: string; // "test_base_cases"
  message: string; // "RecursionError: maximum recursion depth exceeded"
}

export interface TestResult {
  passed: number;
  total: number;
  failed: FailedTest[];
  rawOutput: string; // pytest çıktısı (kırpılmış)
}

export interface Evidence {
  file?: string; // "fib.py"
  lineStart?: number;
  lineEnd?: number;
  test?: string; // "test_base_cases"
  note: string;
}

export interface CriterionScore {
  criterion: string;
  score: number;
  max: number;
  justification: string;
  evidence: Evidence[];
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentName: string;
  source: SubmissionSource;
  repoUrl?: string;
  code?: string; // paste ise kod; repo ise ana dosyanın içeriği (UI'da göstermek için)
  status: SubmissionStatus;
  testResult?: TestResult;
  graderScore?: number; // AI toplamı (0-100)
  breakdown?: CriterionScore[];
  errorTags: string[]; // ["missing_base_case", "poor_naming"]
  graderSummary?: string;
  approvalStatus: ApprovalStatus;
  finalScore?: number; // hocanın onayladığı puan
  teacherNote?: string;
  createdAt: string;
  approvedAt?: string;
}

// ---------- Agent izleri ----------
export type AgentName = "grader" | "analyzer" | "coach";
export type TraceKind = "thought" | "tool_call" | "tool_result" | "final" | "error";
export type TraceStatus = "running" | "ok" | "error";

export interface TraceEvent {
  id: number;
  submissionId: string | null; // analyzer için null
  agentName: AgentName;
  kind: TraceKind;
  toolName?: string; // "run_tests"
  status: TraceStatus;
  summary: string; // UI'da tek satır: "Sandbox testi çalıştı: 2/5 geçti"
  input?: unknown; // tool argümanları (detay açılınca gösterilir)
  output?: unknown; // tool sonucu (kırpılmış)
  createdAt: string;
}

// ---------- Sınıf analizi ----------
export interface ErrorCluster {
  tag: string; // "missing_base_case"
  label: string; // "Eksik base case"
  count: number;
  ratio: number; // 0..1
  students: string[];
  description: string;
}

export interface ConsistencyFlag {
  id: string;
  tag: string;
  submissionIds: string[];
  studentNames: string[];
  scores: number[];
  message: string;
  resolved: boolean;
}

export interface NextLessonStep {
  minute: string; // "0-3"
  action: string;
}

export interface NextLessonCard {
  title: string;
  concepts: string[];
  steps: NextLessonStep[];
  boardExample: { title: string; code: string; question: string };
}

export interface ClassAnalysis {
  assignmentId: string;
  updatedAt: string;
  submissionCount: number;
  averageScore: number;
  summary: string;
  clusters: ErrorCluster[];
  flags: ConsistencyFlag[];
  nextLesson: NextLessonCard | null;
}

// ---------- Koç ----------
export interface CoachHint {
  level: 1 | 2 | 3; // 1 = yönlendirici soru, 2 = nereye bak, 3 = neredeyse çözüm
  text: string;
}

export interface CoachFeedback {
  submissionId: string;
  finalScore: number;
  summary: string;
  strengths: string[];
  whyPointsLost: string[];
  hints: CoachHint[];
  practiceTask: { title: string; description: string; starterCode?: string };
  createdAt: string;
}

// ---------- İstek gövdeleri ----------
export interface CreateSubmissionBody {
  assignmentId: string;
  studentName: string;
  repoUrl?: string; // ikisinden biri zorunlu
  code?: string;
}

export interface ApproveBody {
  finalScore: number;
  teacherNote?: string; // finalScore !== graderScore ise zorunlu
}

/*
ENDPOINT'LER (Kişi A uygular)

-- Oturum (herkese açık) --
POST /api/auth/login                        body: LoginBody -> { user: SessionUser }
                                            (IP başına dakikada 10 deneme, httpOnly JWT cookie kurar)
POST /api/auth/logout                       -> { ok: true }   (cookie siler)
GET  /api/auth/me                           -> SessionUser | null   (null = giriş yok)

-- Öğrenci (giriş yapan öğrencinin kendi verisi) --
GET  /api/me/submissions                    -> Submission[]

GET  /api/assignments                       -> Assignment[]
GET  /api/assignments/:id                   -> Assignment
GET  /api/assignments/:id/submissions       -> Submission[]
GET  /api/assignments/:id/analysis          -> ClassAnalysis
POST /api/submissions                       body: CreateSubmissionBody -> { submission: Submission }
                                            (Grader arka planda başlar, sonra Analyzer otomatik çalışır)
GET  /api/submissions/:id                   -> Submission
POST /api/submissions/:id/approve           body: ApproveBody -> { submission: Submission }
                                            (Coach arka planda başlar)
GET  /api/submissions/:id/coach             -> CoachFeedback | null   (null = henüz yok / onay bekliyor)
POST /api/flags/:id/resolve                 -> { ok: true }
GET  /api/traces?submissionId=&agent=       -> TraceEvent[]
GET  /api/traces/stream?submissionId=&assignmentId=
     SSE: "event: trace\ndata: <TraceEvent JSON>\n\n"
          "event: done\ndata: {\"agentName\":\"grader\"}\n\n"
*/
