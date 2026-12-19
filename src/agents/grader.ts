// Agent 1 — Grader (teslim başına).
// Kodu alır, gizli testleri sandbox'ta çalıştırır, her rubric kriterini kanıtla puanlar.
import {
  mkdirSync, rmSync, writeFileSync, readdirSync, readFileSync, statSync, existsSync,
} from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { db, toJson, rowToSubmission, rowToAssignment } from "@/lib/db";
import { cloneRepo } from "@/lib/git";
import { runTests } from "@/lib/sandbox";
import type { LlmToolDef } from "@/lib/llm";
import type { CriterionScore, Evidence, TestResult } from "@/lib/types";
import { runAgent, type ToolHandler } from "./runner";

// Sabit hata etiketi sözlüğü.
export const ERROR_TAGS = [
  "missing_base_case",
  "off_by_one",
  "no_recursion",
  "missing_input_validation",
  "wrong_exception",
  "poor_naming",
  "inefficient",
  "syntax_error",
] as const;

const MAIN_FILE = "fib.py";
const MAX_FILE_CHARS = 8000;

function workDirFor(submissionId: string): string {
  return join(process.cwd(), "data", "work", submissionId);
}

const SYSTEM = `Sen titiz bir programlama ödevi değerlendiricisisin (Grader).
Türkçe çalış. Adımların:
1. Önce fetch_code ile kodu al, list_files ve read_file ile incele.
2. run_tests ile gizli testleri sandbox'ta çalıştır.
3. Başarısız testlerin KÖK NEDENİNİ kodda bul (satır satır).
4. Her rubric kriteri için score_criterion çağır; en az bir somut KANIT ver (dosya+satır veya test adı). Tahminle puan verme, gördüğünü yaz.
5. Tüm kriterler puanlandıktan sonra finish çağır; error_tags yalnızca sabit sözlükten seçilir.
Kurallar: Dosya kanıtı verirsen o dosya ve satırlar gerçekten var olmalı. Puanlar kriterin maksimumunu aşamaz.`;

const TOOLS: LlmToolDef[] = [
  {
    type: "function",
    function: {
      name: "fetch_code",
      description: "Teslimi çalışma klasörüne alır (repo ise klonlar, paste ise fib.py yazar).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_files",
      description: "Çalışma klasöründeki dosyaları listeler.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Çalışma klasöründeki bir dosyayı okur (satır numaralarıyla).",
      parameters: {
        type: "object",
        properties: { path: { type: "string", description: "Göreli dosya yolu, örn. fib.py" } },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_tests",
      description: "Gizli testleri Docker sandbox'ta çalıştırır ve sonucu döndürür.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "score_criterion",
      description: "Tek bir rubric kriterini puanlar. En az bir kanıt zorunludur.",
      parameters: {
        type: "object",
        properties: {
          criterion: { type: "string", description: "Rubric kriter adı (birebir)" },
          score: { type: "number", description: "Verilen puan (0..max)" },
          justification: { type: "string", description: "Kısa gerekçe" },
          evidence: {
            type: "array",
            description: "Kanıtlar (en az 1)",
            items: {
              type: "object",
              properties: {
                file: { type: "string" },
                lineStart: { type: "number" },
                lineEnd: { type: "number" },
                test: { type: "string" },
                note: { type: "string" },
              },
              required: ["note"],
            },
          },
        },
        required: ["criterion", "score", "justification", "evidence"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "finish",
      description: "Tüm kriterler puanlandıktan sonra değerlendirmeyi tamamlar.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "Kısa Türkçe değerlendirme özeti" },
          error_tags: {
            type: "array",
            items: { type: "string", enum: ERROR_TAGS as unknown as string[] },
            description: "Tespit edilen hata etiketleri (sabit sözlükten)",
          },
        },
        required: ["summary", "error_tags"],
      },
    },
  },
];

/** Grader'ı bir teslim için çalıştırır. Başarılıysa submissions satırını günceller. */
export async function runGrader(submissionId: string): Promise<void> {
  const subRow = db.prepare("SELECT * FROM submissions WHERE id = ?").get(submissionId);
  if (!subRow) throw new Error(`Teslim bulunamadı: ${submissionId}`);
  const sub = rowToSubmission(subRow as any);
  const asgRow = db.prepare("SELECT * FROM assignments WHERE id = ?").get(sub.assignmentId);
  if (!asgRow) throw new Error(`Ödev bulunamadı: ${sub.assignmentId}`);
  const asg = rowToAssignment(asgRow as any);

  db.prepare("UPDATE submissions SET status = 'grading' WHERE id = ?").run(submissionId);

  const workDir = workDirFor(submissionId);
  const scores = new Map<string, CriterionScore>();

  // ---------- Çalışma klasörü yardımcıları ----------
  function listFiles(): string[] {
    const out: string[] = [];
    function walk(dir: string) {
      if (out.length > 200) return;
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === ".git" || e.name === "node_modules") continue;
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else out.push(relative(workDir, full).split("\\").join("/"));
      }
    }
    if (existsSync(workDir)) walk(workDir);
    return out;
  }

  function safeResolve(p: string): string {
    const full = resolve(workDir, p);
    const rel = relative(workDir, full);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      throw new Error("Yol çalışma klasörünün dışına çıkamaz.");
    }
    return full;
  }

  // ---------- Handler'lar ----------
  const handlers: Record<string, ToolHandler> = {
    fetch_code: async () => {
      rmSync(workDir, { recursive: true, force: true });
      mkdirSync(workDir, { recursive: true });
      if (sub.source === "repo") {
        if (!sub.repoUrl) throw new Error("Repo URL yok.");
        await cloneRepo(sub.repoUrl, workDir);
      } else {
        if (!sub.code) throw new Error("Yapıştırılan kod yok.");
        writeFileSync(join(workDir, MAIN_FILE), sub.code, "utf8");
      }
      const files = listFiles();
      let mainRel = MAIN_FILE;
      if (!existsSync(join(workDir, MAIN_FILE))) {
        const firstPy = files.find((f) => f.endsWith(".py"));
        if (firstPy) mainRel = firstPy;
      }
      const mainPath = join(workDir, mainRel);
      const content = existsSync(mainPath) ? readFileSync(mainPath, "utf8") : "";
      // Repo içeriğini UI'da göstermek için submissions.code'a yaz.
      db.prepare("UPDATE submissions SET code = ? WHERE id = ?").run(content, submissionId);
      return {
        result: { files, mainFile: mainRel, preview: content.slice(0, 1500) },
        summary: `Kod alındı (${files.length} dosya, ana dosya: ${mainRel}).`,
      };
    },

    list_files: () => {
      const files = listFiles();
      return { result: { files }, summary: `${files.length} dosya listelendi.` };
    },

    read_file: (args) => {
      const p = String(args.path ?? "");
      const full = safeResolve(p);
      if (!existsSync(full) || !statSync(full).isFile()) {
        throw new Error(`Dosya bulunamadı: ${p}`);
      }
      const raw = readFileSync(full, "utf8");
      const lines = raw.split("\n");
      const numbered = lines.map((l, i) => `${i + 1}\t${l}`).join("\n");
      return {
        result: { path: p, lineCount: lines.length, content: numbered.slice(0, MAX_FILE_CHARS) },
        summary: `${p} okundu (${lines.length} satır).`,
      };
    },

    run_tests: async () => {
      const result: TestResult = await runTests({ codeDir: workDir, hiddenTests: asg.hiddenTests });
      db.prepare("UPDATE submissions SET test_result = ? WHERE id = ?").run(toJson(result), submissionId);
      return { result, summary: `Sandbox testi: ${result.passed}/${result.total} geçti.` };
    },

    score_criterion: (args) => {
      const criterion = String(args.criterion ?? "");
      const rubricItem = asg.rubric.find((r) => r.criterion === criterion);
      if (!rubricItem) {
        throw new Error(
          `Geçersiz kriter '${criterion}'. Geçerli kriterler: ${asg.rubric.map((r) => r.criterion).join(", ")}`,
        );
      }
      const score = Number(args.score);
      if (!Number.isFinite(score) || score < 0 || score > rubricItem.max) {
        throw new Error(`'${criterion}' puanı 0 ile ${rubricItem.max} arasında olmalı.`);
      }
      const evidence = Array.isArray(args.evidence) ? (args.evidence as Evidence[]) : [];
      if (evidence.length === 0) throw new Error("En az bir kanıt zorunludur.");

      // Dosya kanıtlarını doğrula.
      for (const ev of evidence) {
        if (ev.file) {
          const full = safeResolve(ev.file);
          if (!existsSync(full) || !statSync(full).isFile()) {
            throw new Error(`Kanıttaki dosya yok: ${ev.file}`);
          }
          const lineCount = readFileSync(full, "utf8").split("\n").length;
          if (ev.lineStart != null && (ev.lineStart < 1 || ev.lineStart > lineCount)) {
            throw new Error(`${ev.file} içinde ${ev.lineStart}. satır yok (dosya ${lineCount} satır).`);
          }
          if (ev.lineEnd != null && (ev.lineEnd < 1 || ev.lineEnd > lineCount)) {
            throw new Error(`${ev.file} içinde ${ev.lineEnd}. satır yok (dosya ${lineCount} satır).`);
          }
        }
      }

      scores.set(criterion, {
        criterion,
        score,
        max: rubricItem.max,
        justification: String(args.justification ?? ""),
        evidence,
      });
      return {
        result: { ok: true, scored: criterion },
        summary: `Kriter '${criterion}': ${score}/${rubricItem.max}`,
      };
    },

    finish: (args) => {
      const missing = asg.rubric.filter((r) => !scores.has(r.criterion)).map((r) => r.criterion);
      if (missing.length > 0) {
        throw new Error(`Şu kriterler henüz puanlanmadı: ${missing.join(", ")}`);
      }
      const breakdown = asg.rubric.map((r) => scores.get(r.criterion)!);
      const total = breakdown.reduce((s, c) => s + c.score, 0);
      const tags = (Array.isArray(args.error_tags) ? args.error_tags : [])
        .map(String)
        .filter((t) => (ERROR_TAGS as readonly string[]).includes(t));
      const summary = String(args.summary ?? "");

      db.prepare(
        `UPDATE submissions
         SET grader_score = ?, breakdown = ?, error_tags = ?, grader_summary = ?, status = 'graded'
         WHERE id = ?`,
      ).run(total, toJson(breakdown), toJson(tags), summary, submissionId);

      return {
        result: { graderScore: total, errorTags: tags, breakdown },
        summary: `Değerlendirme tamamlandı: ${total}/100`,
      };
    },
  };

  const userMessage =
    `Teslimi değerlendir. Öğrenci: ${sub.studentName}. Kaynak: ${sub.source}` +
    (sub.source === "repo" ? ` (${sub.repoUrl}).` : " (yapıştırılan kod).") +
    `\nÖdev: ${asg.title}\nRubric: ${asg.rubric.map((r) => `${r.criterion} (max ${r.max})`).join(", ")}` +
    `\nÖnce fetch_code ile başla.`;

  await runAgent({
    agentName: "grader",
    assignmentId: sub.assignmentId,
    submissionId,
    system: SYSTEM,
    userMessage,
    tools: TOOLS,
    handlers,
  });
}
