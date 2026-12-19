// Agent 3 — Coach (onaydan sonra, teslim başına).
// Hocanın final puanını ve notunu baz alır, Socratic (çözümü vermeyen) kişisel geri bildirim üretir.
//
// Saf yardımcılar (getSubmissionForCoach / getClassContext / saveFeedback) LLM'siz test edilebilir.
import { db, toJson, rowToSubmission, rowToAnalysis } from "@/lib/db";
import type { LlmToolDef } from "@/lib/llm";
import type { CoachFeedback, CoachHint } from "@/lib/types";
import { runAgent, type ToolHandler } from "./runner";
import { ERROR_TAGS } from "./grader";

// ---------- Saf yardımcılar ----------

/** Koç için teslim bağlamı: final puan, not, test, kriterler, etiketler, kod. */
export function getSubmissionForCoach(submissionId: string) {
  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(submissionId);
  if (!row) throw new Error(`Teslim bulunamadı: ${submissionId}`);
  const s = rowToSubmission(row as any);
  return {
    id: s.id,
    studentName: s.studentName,
    finalScore: s.finalScore ?? null,
    teacherNote: s.teacherNote ?? null,
    test: s.testResult ? `${s.testResult.passed}/${s.testResult.total}` : null,
    failedTests: s.testResult?.failed ?? [],
    criteria: (s.breakdown ?? []).map((c) => ({
      criterion: c.criterion,
      score: c.score,
      max: c.max,
      justification: c.justification,
    })),
    errorTags: s.errorTags,
    code: s.code ?? "",
  };
}

/** Sınıf bağlamı: son analizdeki kümeler, AD VERMEDEN ("bu hatayı yapan tek sen değilsin"). */
export function getClassContext(assignmentId: string) {
  const row = db
    .prepare("SELECT * FROM class_analysis WHERE assignment_id = ? ORDER BY id DESC LIMIT 1")
    .get(assignmentId);
  if (!row) return { clusters: [] as Array<{ tag: string; label: string; count: number; description: string }> };
  const analysis = rowToAnalysis(row as any);
  return {
    clusters: analysis.clusters.map((c) => ({
      tag: c.tag,
      label: c.label,
      count: c.count,
      description: c.description,
    })),
  };
}

export interface SaveFeedbackInput {
  summary: string;
  strengths: string[];
  whyPointsLost: string[];
  hints: CoachHint[];
  practiceTask: { title: string; description: string; starterCode?: string };
}

/** Geri bildirimi doğrular ve kaydeder. Puan olarak her zaman hocanın final_score'u kullanılır. */
export function saveFeedback(submissionId: string, input: SaveFeedbackInput): CoachFeedback {
  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(submissionId);
  if (!row) throw new Error(`Teslim bulunamadı: ${submissionId}`);
  const s = rowToSubmission(row as any);
  if (s.approvalStatus !== "approved" || typeof s.finalScore !== "number") {
    throw new Error("Teslim onaylanmadan koçluk yapılamaz.");
  }

  const hints = Array.isArray(input.hints) ? input.hints : [];
  if (hints.length !== 3) {
    throw new Error("Tam olarak 3 ipucu gerekir (seviye 1, 2, 3).");
  }

  const feedback: CoachFeedback = {
    submissionId,
    finalScore: s.finalScore, // her zaman hocanın onayladığı puan
    summary: input.summary || "",
    strengths: input.strengths ?? [],
    whyPointsLost: input.whyPointsLost ?? [],
    hints: hints
      .map((h, i) => ({ level: (h.level ?? i + 1) as 1 | 2 | 3, text: String(h.text ?? "") }))
      .sort((a, b) => a.level - b.level),
    practiceTask: {
      title: input.practiceTask?.title ?? "",
      description: input.practiceTask?.description ?? "",
      starterCode: input.practiceTask?.starterCode,
    },
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    "INSERT OR REPLACE INTO coach_feedback (submission_id, data) VALUES (?, ?)",
  ).run(submissionId, toJson(feedback));
  return feedback;
}

// ---------- Agent (LLM) ----------
const SYSTEM = `Sen bir programlama koçusun (Coach). Türkçe, sıcak ve cesaretlendirici çalış.
İlkeler:
- SOCRATIC OL: Çözümü veya düzeltilmiş kodu ASLA doğrudan verme. Yönlendirici sorular ve ipuçları ver.
- 3 ipucu, kademeli: seviye 1 = yönlendirici soru, seviye 2 = nereye bakmalı, seviye 3 = neredeyse çözüm (ama kodu yazma).
- Puan olarak her zaman hocanın final puanını kullan; varsa hocanın notunu dikkate al.
- get_class_context ile "bu hatayı yapan tek sen değilsin" bağlamını kur (isim verme).
- Pratik görevi SADECE öğrencinin eksik etiketlerine yönelik olsun.
Akış: get_submission → get_class_context → save_feedback → finish.`;

const TOOLS: LlmToolDef[] = [
  {
    type: "function",
    function: {
      name: "get_submission",
      description: "Teslimin final puanı, hoca notu, test sonucu, kriter puanları, etiketler ve kodu.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "get_class_context",
      description: "Son sınıf analizindeki hata kümeleri (ad vermeden).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "save_feedback",
      description: "Koç geri bildirimini kaydeder.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string" },
          strengths: { type: "array", items: { type: "string" } },
          why_points_lost: { type: "array", items: { type: "string" } },
          hints: {
            type: "array",
            description: "Tam 3 ipucu, kademeli",
            items: {
              type: "object",
              properties: {
                level: { type: "number", enum: [1, 2, 3] },
                text: { type: "string" },
              },
              required: ["level", "text"],
            },
          },
          practice_task: {
            type: "object",
            properties: {
              title: { type: "string" },
              description: { type: "string" },
              starterCode: { type: "string" },
            },
            required: ["title", "description"],
          },
        },
        required: ["summary", "strengths", "why_points_lost", "hints", "practice_task"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "finish",
      description: "Koçluğu tamamlar.",
      parameters: { type: "object", properties: {} },
    },
  },
];

export async function runCoach(submissionId: string): Promise<void> {
  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(submissionId);
  if (!row) throw new Error(`Teslim bulunamadı: ${submissionId}`);
  const s = rowToSubmission(row as any);
  if (s.approvalStatus !== "approved" || typeof s.finalScore !== "number") {
    throw new Error("Teslim onaylanmadan koçluk yapılamaz.");
  }

  const handlers: Record<string, ToolHandler> = {
    get_submission: () => {
      const data = getSubmissionForCoach(submissionId);
      return { result: data, summary: `Teslim okundu (final puan: ${data.finalScore}).` };
    },
    get_class_context: () => {
      const data = getClassContext(s.assignmentId);
      return { result: data, summary: `Sınıf bağlamı okundu (${data.clusters.length} küme).` };
    },
    save_feedback: (args) => {
      const feedback = saveFeedback(submissionId, {
        summary: String(args.summary ?? ""),
        strengths: Array.isArray(args.strengths) ? (args.strengths as string[]) : [],
        whyPointsLost: Array.isArray(args.why_points_lost) ? (args.why_points_lost as string[]) : [],
        hints: Array.isArray(args.hints) ? (args.hints as CoachHint[]) : [],
        practiceTask: (args.practice_task as SaveFeedbackInput["practiceTask"]) ?? {
          title: "",
          description: "",
        },
      });
      return {
        result: { ok: true, hints: feedback.hints.length },
        summary: "Koç geri bildirimi kaydedildi.",
      };
    },
    finish: () => ({ result: { ok: true }, summary: "Koçluk tamamlandı." }),
  };

  const allowedTags = ERROR_TAGS.join(", ");
  const userMessage =
    `Öğrenci ${s.studentName} için koçluk yap. Final puanı: ${s.finalScore}.` +
    (s.teacherNote ? ` Hoca notu: "${s.teacherNote}".` : "") +
    ` Eksik etiketler get_submission'dan gelecek. Geçerli etiket sözlüğü: ${allowedTags}.` +
    ` get_submission ile başla.`;

  await runAgent({
    agentName: "coach",
    assignmentId: s.assignmentId,
    submissionId,
    system: SYSTEM,
    userMessage,
    tools: TOOLS,
    handlers,
  });
}
