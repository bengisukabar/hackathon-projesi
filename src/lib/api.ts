// UI tüm verilere bu dosya üzerinden erişir. Mock ↔ gerçek API geçişi tek yerden.
// .env.local:  NEXT_PUBLIC_USE_MOCK=1   (sadece geliştirme)
// Sunucuda bu değişken TANIMLANMAZ → her zaman gerçek API.
import type {
  Assignment, Submission, ClassAnalysis, CoachFeedback, TraceEvent,
  CreateSubmissionBody, ApproveBody, SessionUser, LoginBody, RegisterBody,
} from "./types";
import * as mock from "./mock";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "1";
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

export class ApiAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiAuthError";
    this.status = status;
  }
}

async function http<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = body.error ?? `İstek başarısız (${res.status})`;
    if (res.status === 401 || res.status === 403) {
      throw new ApiAuthError(res.status, message);
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // ---------- Oturum ----------
  async login(body: LoginBody): Promise<{ user: SessionUser }> {
    if (USE_MOCK) return delay().then(() => ({ user: mock.mockSessionUser }));
    return http("/api/auth/login", { method: "POST", body: JSON.stringify(body) });
  },

  /** Öğrenci kaydı. Başarılıysa sunucu oturum cookie'si kurar. */
  async register(body: RegisterBody): Promise<{ user: SessionUser }> {
    if (USE_MOCK) {
      return delay().then(() => ({
        user: {
          id: `user_${Date.now()}`,
          username: body.username,
          role: "student",
          displayName: body.displayName,
          studentName: body.displayName.trim(),
        },
      }));
    }
    return http("/api/auth/register", { method: "POST", body: JSON.stringify(body) });
  },

  async logout(): Promise<{ ok: true }> {
    if (USE_MOCK) return delay().then(() => ({ ok: true as const }));
    return http("/api/auth/logout", { method: "POST" });
  },

  /** Giriş yoksa null döner (hata fırlatmaz). */
  async me(): Promise<SessionUser | null> {
    if (USE_MOCK) return delay().then(() => mock.mockSessionUser);
    const res = await fetch("/api/auth/me", {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (res.status === 401) return null;
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      const message = b.error ?? `İstek başarısız (${res.status})`;
      if (res.status === 403) {
        throw new ApiAuthError(403, message);
      }
      throw new Error(message);
    }
    return res.json() as Promise<SessionUser | null>;
  },

  /** Giriş yapan öğrencinin kendi teslimleri. */
  async mySubmissions(): Promise<Submission[]> {
    if (USE_MOCK) {
      return delay().then(() =>
        mock.mockSessionUser.studentName
          ? mock.mockSubmissions.filter(
              (s) => s.studentName === mock.mockSessionUser.studentName
            )
          : mock.mockSubmissions
      );
    }
    return http("/api/me/submissions");
  },

  async listAssignments(): Promise<Assignment[]> {
    if (USE_MOCK) return delay().then(() => [mock.mockAssignment]);
    return http("/api/assignments");
  },

  async getAssignment(id: string): Promise<Assignment> {
    if (USE_MOCK) return delay().then(() => mock.mockAssignment);
    return http(`/api/assignments/${id}`);
  },

  async listSubmissions(assignmentId: string): Promise<Submission[]> {
    if (USE_MOCK) return delay().then(() => mock.mockSubmissions);
    return http(`/api/assignments/${assignmentId}/submissions`);
  },

  async getAnalysis(assignmentId: string): Promise<ClassAnalysis> {
    if (USE_MOCK) return delay().then(() => mock.mockAnalysis);
    return http(`/api/assignments/${assignmentId}/analysis`);
  },

  async createSubmission(body: CreateSubmissionBody): Promise<{ submission: Submission }> {
    if (USE_MOCK) {
      await delay();
      return {
        submission: {
          id: `sub_${Date.now()}`, assignmentId: body.assignmentId, studentName: body.studentName,
          source: body.repoUrl ? "repo" : "paste", repoUrl: body.repoUrl, code: body.code,
          status: "grading", errorTags: [], approvalStatus: "pending", createdAt: new Date().toISOString(),
        },
      };
    }
    return http("/api/submissions", { method: "POST", body: JSON.stringify(body) });
  },

  async getSubmission(id: string): Promise<Submission> {
    if (USE_MOCK) return delay().then(() => mock.mockSubmissions.find((s) => s.id === id)!);
    return http(`/api/submissions/${id}`);
  },

  /** Başarısız teslimi yeniden değerlendirme kuyruğuna alır. */
  async retrySubmission(id: string): Promise<{ submission: Submission }> {
    if (USE_MOCK) {
      await delay();
      const s = mock.mockSubmissions.find((x) => x.id === id)!;
      return { submission: { ...s, status: "grading" } };
    }
    return http(`/api/submissions/${id}/retry`, { method: "POST" });
  },

  /** Analyzer'ı elle yeniden tetikler. */
  async reanalyze(assignmentId: string): Promise<{ ok: true }> {
    if (USE_MOCK) return delay().then(() => ({ ok: true as const }));
    return http(`/api/assignments/${assignmentId}/reanalyze`, { method: "POST" });
  },

  async approve(id: string, body: ApproveBody): Promise<{ submission: Submission }> {
    if (USE_MOCK) {
      await delay();
      const s = mock.mockSubmissions.find((x) => x.id === id)!;
      return { submission: { ...s, approvalStatus: "approved", finalScore: body.finalScore, teacherNote: body.teacherNote } };
    }
    return http(`/api/submissions/${id}/approve`, { method: "POST", body: JSON.stringify(body) });
  },

  async getCoach(submissionId: string): Promise<CoachFeedback | null> {
    if (USE_MOCK) return delay().then(() => mock.mockCoach[submissionId] ?? null);
    return http(`/api/submissions/${submissionId}/coach`);
  },

  async resolveFlag(flagId: string): Promise<{ ok: true }> {
    if (USE_MOCK) return delay().then(() => ({ ok: true as const }));
    return http(`/api/flags/${flagId}/resolve`, { method: "POST" });
  },

  async listTraces(params: { submissionId?: string; agent?: string }): Promise<TraceEvent[]> {
    if (USE_MOCK) return [];
    const q = new URLSearchParams(params as Record<string, string>).toString();
    return http(`/api/traces?${q}`);
  },

  /** Canlı agent izleri. Döndürdüğü fonksiyon aboneliği kapatır. */
  streamTraces(
    params: { submissionId?: string; assignmentId?: string },
    onEvent: (e: TraceEvent) => void,
    onDone?: (agentName: string) => void,
  ): () => void {
    if (USE_MOCK) return mock.mockTraceStream(params.submissionId ?? "mock", onEvent);
    const q = new URLSearchParams(params as Record<string, string>).toString();
    const es = new EventSource(`/api/traces/stream?${q}`);
    es.addEventListener("trace", (m) => onEvent(JSON.parse((m as MessageEvent).data)));
    es.addEventListener("done", (m) => onDone?.(JSON.parse((m as MessageEvent).data).agentName));
    return () => es.close();
  },
};
