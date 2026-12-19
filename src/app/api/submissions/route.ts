import { randomUUID } from "node:crypto";
import { db, rowToSubmission } from "@/lib/db";
import { json, errorJson, getClientIp, rateLimit } from "@/lib/http";
import { isAllowedRepoUrl } from "@/lib/git";
import { enqueueGrading } from "@/agents/pipeline";
import { requireRole } from "@/lib/auth";
import type { CreateSubmissionBody } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_NAME = 60;
const MAX_CODE_BYTES = 50 * 1024;

export async function POST(req: Request) {
  // Yalnızca hoca yeni teslim değerlendirebilir.
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  // Rate limit: IP başına dakikada 10 teslim.
  const ip = getClientIp(req);
  if (!rateLimit(ip, 10, 60_000)) {
    return errorJson("Çok fazla istek. Lütfen bir dakika sonra tekrar deneyin.", 429);
  }

  let body: CreateSubmissionBody;
  try {
    body = (await req.json()) as CreateSubmissionBody;
  } catch {
    return errorJson("Geçersiz istek gövdesi (JSON bekleniyor).");
  }

  const assignmentId = typeof body.assignmentId === "string" ? body.assignmentId.trim() : "";
  const studentName = typeof body.studentName === "string" ? body.studentName.trim() : "";
  const repoUrl = typeof body.repoUrl === "string" ? body.repoUrl.trim() : "";
  const code = typeof body.code === "string" ? body.code : "";

  // Ödev doğrulaması
  if (!assignmentId) return errorJson("Ödev kimliği (assignmentId) zorunludur.");
  const asg = db.prepare("SELECT id FROM assignments WHERE id = ?").get(assignmentId);
  if (!asg) return errorJson("Ödev bulunamadı.", 404);

  // Öğrenci adı
  if (!studentName) return errorJson("Öğrenci adı zorunludur.");
  if (studentName.length > MAX_NAME) {
    return errorJson(`Öğrenci adı en fazla ${MAX_NAME} karakter olabilir.`);
  }

  // repoUrl / code: tam olarak biri
  const hasRepo = repoUrl.length > 0;
  const hasCode = code.length > 0;
  if (hasRepo === hasCode) {
    return errorJson("Repo URL veya kod yapıştırma alanlarından tam olarak birini doldurun.");
  }

  if (hasRepo && !isAllowedRepoUrl(repoUrl)) {
    return errorJson("Geçersiz repo adresi. Yalnızca https://github.com/ adresleri kabul edilir.");
  }
  if (hasCode && Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    return errorJson("Kod boyutu 50KB sınırını aşıyor.");
  }

  const id = `sub_${randomUUID().slice(0, 12)}`;
  const source = hasRepo ? "repo" : "paste";

  db.prepare(
    `INSERT INTO submissions (id, assignment_id, student_name, source, repo_url, code, status, error_tags, approval_status)
     VALUES (?, ?, ?, ?, ?, ?, 'queued', '[]', 'pending')`,
  ).run(id, assignmentId, studentName, source, hasRepo ? repoUrl : null, hasCode ? code : null);

  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(id);
  const submission = rowToSubmission(row as any);

  // Grader'ı arka planda başlat (sonra Analyzer debounce ile).
  enqueueGrading(id);

  return json({ submission });
}
