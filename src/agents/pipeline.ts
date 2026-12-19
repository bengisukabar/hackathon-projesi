// Orkestrasyon: submission → Grader → (debounce) Analyzer ; approve → Coach.
// - Aynı anda tek Grader (basit in-memory kuyruk).
// - Analyzer art arda tetiklemeleri 5 sn debounce ile birleştirilir.
// - Hata: submission.status='failed' + agent_traces'e kind='error'.
import { db } from "@/lib/db";
import { writeTrace } from "./runner";
import { runGrader } from "./grader";
import { runAnalyzer } from "./analyzer";
import { runCoach } from "./coach";

const ANALYZER_DEBOUNCE_MS = 5000;

// Grader kuyruğu: zincirlenmiş promise ile aynı anda tek çalıştırma.
let graderChain: Promise<void> = Promise.resolve();
const analyzerTimers = new Map<string, ReturnType<typeof setTimeout>>();

function getAssignmentId(submissionId: string): string | null {
  const row = db
    .prepare("SELECT assignment_id FROM submissions WHERE id = ?")
    .get(submissionId) as { assignment_id: string } | undefined;
  return row?.assignment_id ?? null;
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Teslimi Grader kuyruğuna ekler. Hemen döner. */
export function enqueueGrading(submissionId: string): void {
  graderChain = graderChain.then(() => processGrading(submissionId)).catch(() => {});
}

async function processGrading(submissionId: string): Promise<void> {
  const assignmentId = getAssignmentId(submissionId);
  try {
    await runGrader(submissionId);
    if (assignmentId) scheduleAnalyzer(assignmentId);
  } catch (err) {
    db.prepare("UPDATE submissions SET status = 'failed' WHERE id = ?").run(submissionId);
    writeTrace({
      submissionId,
      assignmentId: assignmentId ?? "unknown",
      agentName: "grader",
      kind: "error",
      status: "error",
      summary: `Grader hatası: ${errMsg(err)}`.slice(0, 160),
      output: { error: errMsg(err) },
    });
  }
}

/** Analyzer'ı 5 sn debounce ile tetikler (art arda teslimleri birleştirir). */
export function scheduleAnalyzer(assignmentId: string): void {
  const existing = analyzerTimers.get(assignmentId);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    analyzerTimers.delete(assignmentId);
    runAnalyzer(assignmentId).catch((err) => {
      writeTrace({
        submissionId: null,
        assignmentId,
        agentName: "analyzer",
        kind: "error",
        status: "error",
        summary: `Analyzer hatası: ${errMsg(err)}`.slice(0, 160),
        output: { error: errMsg(err) },
      });
    });
  }, ANALYZER_DEBOUNCE_MS);
  analyzerTimers.set(assignmentId, timer);
}

/** Analyzer'ı debounce beklemeden hemen (arka planda) tetikler. Elle "yeniden analiz" için. */
export function runAnalyzerNow(assignmentId: string): void {
  runAnalyzer(assignmentId).catch((err) => {
    writeTrace({
      submissionId: null,
      assignmentId,
      agentName: "analyzer",
      kind: "error",
      status: "error",
      summary: `Analyzer hatası: ${errMsg(err)}`.slice(0, 160),
      output: { error: errMsg(err) },
    });
  });
}

/** Onaydan sonra Coach'u arka planda başlatır. Hemen döner. */
export function startCoach(submissionId: string): void {
  const assignmentId = getAssignmentId(submissionId);
  runCoach(submissionId).catch((err) => {
    writeTrace({
      submissionId,
      assignmentId: assignmentId ?? "unknown",
      agentName: "coach",
      kind: "error",
      status: "error",
      summary: `Coach hatası: ${errMsg(err)}`.slice(0, 160),
      output: { error: errMsg(err) },
    });
  });
}
