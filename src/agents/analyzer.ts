// Agent 2 — Analyzer (ödev başına). Her Grader'dan sonra çalışır.
// Sınıfı okur, Grader'ı tutarlılık açısından denetler (flag), hocaya "İlk 10 Dakika" kartı çıkarır.
//
// Saf yardımcılar (detectConsistencyFlags / computeClusters / saveAnalysis / summarizeSubmissions /
// compareByTag) LLM'siz çağrılabilir ve test edilebilir. Handler'lar bunları sarar.
import { db, toJson, rowToSubmission, rowToAnalysis, rowToAssignment } from "@/lib/db";
import type { LlmToolDef } from "@/lib/llm";
import type {
  Submission, ClassAnalysis, ConsistencyFlag, ErrorCluster, NextLessonCard,
} from "@/lib/types";
import { runAgent, type ToolHandler } from "./runner";

export const TAG_LABELS: Record<string, string> = {
  missing_base_case: "Eksik base case",
  off_by_one: "Bir kayma hatası (off-by-one)",
  no_recursion: "Özyineleme kullanılmamış",
  missing_input_validation: "Girdi doğrulama yok",
  wrong_exception: "Yanlış istisna türü",
  poor_naming: "Anlamsız isimlendirme",
  inefficient: "Verimsiz çözüm",
  syntax_error: "Sözdizimi hatası",
};

const CONSISTENCY_THRESHOLD = 10;

// ---------- DB okuma ----------
function gradedSubmissions(assignmentId: string): Submission[] {
  const rows = db
    .prepare("SELECT * FROM submissions WHERE assignment_id = ? AND status = 'graded' ORDER BY created_at, id")
    .all(assignmentId);
  return rows.map((r) => rowToSubmission(r as any)).filter((s) => s.testResult);
}

function latestAnalysis(assignmentId: string): ClassAnalysis | null {
  const row = db
    .prepare("SELECT * FROM class_analysis WHERE assignment_id = ? ORDER BY id DESC LIMIT 1")
    .get(assignmentId);
  return row ? rowToAnalysis(row as any) : null;
}

// ---------- Saf yardımcılar (LLM'siz test edilebilir) ----------

/** Özet: her teslim için ad, test, puan, kriter puanları, etiketler, onay durumu. */
export function summarizeSubmissions(assignmentId: string) {
  return gradedSubmissions(assignmentId).map((s) => ({
    id: s.id,
    studentName: s.studentName,
    test: `${s.testResult!.passed}/${s.testResult!.total}`,
    graderScore: s.graderScore ?? null,
    criteria: (s.breakdown ?? []).map((c) => ({ criterion: c.criterion, score: c.score, max: c.max })),
    errorTags: s.errorTags,
    approvalStatus: s.approvalStatus,
  }));
}

/** Belirli etiketi taşıyan teslimlerin kriter bazlı puan tablosu. */
export function compareByTag(assignmentId: string, tag: string) {
  return gradedSubmissions(assignmentId)
    .filter((s) => s.errorTags.includes(tag))
    .map((s) => ({
      id: s.id,
      studentName: s.studentName,
      test: `${s.testResult!.passed}/${s.testResult!.total}`,
      graderScore: s.graderScore ?? null,
      criteria: Object.fromEntries((s.breakdown ?? []).map((c) => [c.criterion, c.score])),
    }));
}

/**
 * Tutarlılık kuralı: Aynı etiket + aynı test sonucuna sahip iki teslim arasında
 * toplam VEYA herhangi bir kriter puanı farkı >= 10 ise flag çıkar.
 */
export function detectConsistencyFlags(subs: Submission[]): ConsistencyFlag[] {
  const graded = subs.filter((s) => s.testResult && typeof s.graderScore === "number");
  const out = new Map<string, ConsistencyFlag>();

  for (let i = 0; i < graded.length; i++) {
    for (let j = i + 1; j < graded.length; j++) {
      const a = graded[i];
      const b = graded[j];
      if (a.testResult!.passed !== b.testResult!.passed) continue;
      if (a.testResult!.total !== b.testResult!.total) continue;

      const commonTags = a.errorTags.filter((t) => b.errorTags.includes(t));
      if (commonTags.length === 0) continue;

      const totalDiff = Math.abs((a.graderScore as number) - (b.graderScore as number));
      let maxCritDiff = 0;
      let critName = "";
      if (a.breakdown && b.breakdown) {
        for (const ca of a.breakdown) {
          const cb = b.breakdown.find((x) => x.criterion === ca.criterion);
          if (cb) {
            const d = Math.abs(ca.score - cb.score);
            if (d > maxCritDiff) {
              maxCritDiff = d;
              critName = ca.criterion;
            }
          }
        }
      }

      if (totalDiff < CONSISTENCY_THRESHOLD && maxCritDiff < CONSISTENCY_THRESHOLD) continue;

      const tag = commonTags[0];
      const pair = [a, b].sort((x, y) => (x.id < y.id ? -1 : 1));
      const ids = pair.map((p) => p.id);
      const id = `flag_${tag}_${ids.join("_")}`;
      const names = pair.map((p) => p.studentName);
      const scores = pair.map((p) => p.graderScore as number);
      const critPart = critName ? `'${critName}' kriterini` : "kriter puanlarını";

      out.set(id, {
        id,
        tag,
        submissionIds: ids,
        studentNames: names,
        scores,
        resolved: false,
        message:
          `${names[0]} ve ${names[1]} aynı hata etiketini (${tag}) taşıyor ve aynı test sonucunu ` +
          `(${a.testResult!.passed}/${a.testResult!.total}) alıyor, ancak Grader puanları ${scores[0]} ve ${scores[1]}. ` +
          `${critPart} kontrol edin.`,
      });
    }
  }
  return [...out.values()];
}

/** Etiket sıklığından hata kümeleri üretir (LLM açıklama vermezse yedek). */
export function computeClusters(subs: Submission[]): ErrorCluster[] {
  const total = subs.length || 1;
  const byTag = new Map<string, string[]>();
  for (const s of subs) {
    for (const t of s.errorTags) {
      if (!byTag.has(t)) byTag.set(t, []);
      byTag.get(t)!.push(s.studentName);
    }
  }
  return [...byTag.entries()]
    .map(([tag, students]) => ({
      tag,
      label: TAG_LABELS[tag] ?? tag,
      count: students.length,
      ratio: Math.round((students.length / total) * 100) / 100,
      students,
      description: `${TAG_LABELS[tag] ?? tag} hatasını ${students.length} öğrenci yaptı.`,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface SaveAnalysisInput {
  summary: string;
  clusters?: ErrorCluster[];
  flags?: ConsistencyFlag[];
  nextLesson?: NextLessonCard | null;
}

/**
 * Analizi kaydeder. Kod-tabanlı tutarlılık flag'lerini LLM flag'leriyle birleştirir,
 * daha önce `resolved` işaretlenen flag'leri (aynı tag + aynı teslim seti) yeniden açmaz.
 */
export function saveAnalysis(assignmentId: string, input: SaveAnalysisInput): ClassAnalysis {
  const subs = gradedSubmissions(assignmentId);
  const submissionCount = subs.length;
  const scored = subs.filter((s) => typeof s.graderScore === "number");
  const averageScore = scored.length
    ? Math.round(scored.reduce((sum, s) => sum + (s.graderScore as number), 0) / scored.length)
    : 0;

  // Flag'leri birleştir (kod-tabanlı + LLM), id'ye göre tekilleştir.
  const merged = new Map<string, ConsistencyFlag>();
  for (const f of detectConsistencyFlags(subs)) merged.set(f.id, f);
  for (const f of input.flags ?? []) {
    if (f && f.id) merged.set(f.id, { ...f, resolved: f.resolved ?? false });
  }

  // Önceki analizde resolved işaretli flag'leri taşı (tag + teslim seti eşleşiyorsa).
  const prev = latestAnalysis(assignmentId);
  const resolvedKeys = new Set(
    (prev?.flags ?? [])
      .filter((f) => f.resolved)
      .map((f) => `${f.tag}|${[...f.submissionIds].sort().join(",")}`),
  );
  const flags = [...merged.values()].map((f) => {
    const key = `${f.tag}|${[...f.submissionIds].sort().join(",")}`;
    return resolvedKeys.has(key) ? { ...f, resolved: true } : f;
  });

  const clusters =
    input.clusters && input.clusters.length > 0 ? input.clusters : computeClusters(subs);

  const analysis: ClassAnalysis = {
    assignmentId,
    updatedAt: new Date().toISOString(),
    submissionCount,
    averageScore,
    summary: input.summary || "",
    clusters,
    flags,
    nextLesson: input.nextLesson ?? null,
  };

  db.prepare("INSERT INTO class_analysis (assignment_id, data) VALUES (?, ?)").run(
    assignmentId,
    toJson(analysis),
  );
  return analysis;
}

// ---------- Agent (LLM) ----------
const SYSTEM = `Sen bir eğitim analisti ve Grader denetçisisin (Analyzer). Türkçe çalış.
Görevlerin:
1. get_all_submissions ile sınıfın tamamını oku.
2. Ortak hata etiketleri için compare_scores(tag) ile Grader puanlarını karşılaştır.
3. En sık 1-2 hata kavramına göre hocaya "İlk 10 Dakika" dersi hazırla:
   3 adım (dakika aralıklı), tahtada çözülecek bir edge-case kodu ve bir soru. ÖĞRENCİ ADI KULLANMA.
4. save_analysis ile özet, kümeler ve İlk 10 Dakika kartını kaydet, sonra finish.
Tutarlılık flag'leri sistem tarafından otomatik hesaplanır; sen kümelere ve derse odaklan.`;

const TOOLS: LlmToolDef[] = [
  {
    type: "function",
    function: {
      name: "get_all_submissions",
      description: "Değerlendirilmiş tüm teslimlerin özetini döndürür.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "compare_scores",
      description: "Belirli bir hata etiketini taşıyan teslimlerin kriter bazlı puanlarını döndürür.",
      parameters: {
        type: "object",
        properties: { tag: { type: "string", description: "Hata etiketi, örn. missing_base_case" } },
        required: ["tag"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "save_analysis",
      description: "Sınıf analizini kaydeder (özet, kümeler, İlk 10 Dakika kartı).",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "Sınıfın genel durumu (1-2 cümle)" },
          clusters: {
            type: "array",
            description: "Hata kümeleri",
            items: {
              type: "object",
              properties: {
                tag: { type: "string" },
                label: { type: "string" },
                count: { type: "number" },
                ratio: { type: "number" },
                students: { type: "array", items: { type: "string" } },
                description: { type: "string" },
              },
              required: ["tag", "label", "count", "students", "description"],
            },
          },
          next_lesson: {
            type: "object",
            description: "İlk 10 Dakika kartı (öğrenci adı içermez)",
            properties: {
              title: { type: "string" },
              concepts: { type: "array", items: { type: "string" } },
              steps: {
                type: "array",
                items: {
                  type: "object",
                  properties: { minute: { type: "string" }, action: { type: "string" } },
                  required: ["minute", "action"],
                },
              },
              boardExample: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  code: { type: "string" },
                  question: { type: "string" },
                },
                required: ["title", "code", "question"],
              },
            },
            required: ["title", "concepts", "steps", "boardExample"],
          },
        },
        required: ["summary", "next_lesson"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "finish",
      description: "Analizi tamamlar.",
      parameters: { type: "object", properties: {} },
    },
  },
];

export async function runAnalyzer(assignmentId: string): Promise<void> {
  const asgRow = db.prepare("SELECT * FROM assignments WHERE id = ?").get(assignmentId);
  if (!asgRow) throw new Error(`Ödev bulunamadı: ${assignmentId}`);
  const asg = rowToAssignment(asgRow as any);

  // Değerlendirilmiş teslim yoksa analiz yapma.
  if (gradedSubmissions(assignmentId).length === 0) return;

  const handlers: Record<string, ToolHandler> = {
    get_all_submissions: () => {
      const data = summarizeSubmissions(assignmentId);
      return { result: data, summary: `Sınıf verisi okundu (${data.length} teslim).` };
    },
    compare_scores: (args) => {
      const tag = String(args.tag ?? "");
      const data = compareByTag(assignmentId, tag);
      return { result: data, summary: `'${tag}' etiketi karşılaştırıldı (${data.length} teslim).` };
    },
    save_analysis: (args) => {
      // Şemada required olsa da model next_lesson alanlarını atlayabiliyor;
      // eksikse hatayı tool sonucu olarak geri ver, model aynı turda tam çağırsın.
      const nl = args.next_lesson as NextLessonCard | undefined;
      const steps = (nl as any)?.steps;
      const boardCode = (nl as any)?.boardExample?.code;
      if (!nl || !boardCode || !Array.isArray(steps) || steps.length < 3) {
        throw new Error(
          "next_lesson eksik: boardExample (title, code, question) ve 3 adım zorunlu, save_analysis'i tam haliyle tekrar çağır",
        );
      }
      const analysis = saveAnalysis(assignmentId, {
        summary: String(args.summary ?? ""),
        clusters: Array.isArray(args.clusters) ? (args.clusters as ErrorCluster[]) : undefined,
        flags: Array.isArray(args.flags) ? (args.flags as ConsistencyFlag[]) : undefined,
        nextLesson: (args.next_lesson as NextLessonCard) ?? null,
      });
      return {
        result: { ok: true, flags: analysis.flags.length, clusters: analysis.clusters.length },
        summary: `Sınıf analizi kaydedildi (${analysis.flags.length} uyarı, ${analysis.clusters.length} küme).`,
      };
    },
    finish: () => ({
      result: { ok: true },
      summary: "Sınıf analizi ve 'İlk 10 Dakika' kartı güncellendi.",
    }),
  };

  const userMessage =
    `Ödev: ${asg.title}. Değerlendirilmiş teslimleri analiz et. ` +
    `Önce get_all_submissions çağır, sonra kümeleri ve İlk 10 Dakika kartını hazırla, save_analysis ile kaydet ve finish.`;

  await runAgent({
    agentName: "analyzer",
    assignmentId,
    submissionId: null,
    system: SYSTEM,
    userMessage,
    tools: TOOLS,
    handlers,
  });
}
