import { db, rowToSubmission } from "@/lib/db";
import { json, errorJson } from "@/lib/http";
import { startCoach } from "@/agents/pipeline";
import { requireRole } from "@/lib/auth";
import type { ApproveBody } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
  if (!row) return errorJson("Teslim bulunamadı.", 404);
  const submission = rowToSubmission(row as any);

  if (submission.status !== "graded") {
    return errorJson("Teslim henüz puanlanmadı, onaylanamaz.");
  }

  let body: ApproveBody;
  try {
    body = (await req.json()) as ApproveBody;
  } catch {
    return errorJson("Geçersiz istek gövdesi (JSON bekleniyor).");
  }

  const finalScore = Number(body.finalScore);
  if (!Number.isFinite(finalScore) || finalScore < 0 || finalScore > 100) {
    return errorJson("Final puanı 0 ile 100 arasında olmalıdır.");
  }

  const teacherNote = typeof body.teacherNote === "string" ? body.teacherNote.trim() : "";
  // Puan değiştirildiyse not zorunlu (human-in-the-loop).
  if (finalScore !== submission.graderScore && !teacherNote) {
    return errorJson("Puanı değiştirdiğinizde bir not girmeniz zorunludur.");
  }

  db.prepare(
    `UPDATE submissions
     SET final_score = ?, teacher_note = ?, approval_status = 'approved', approved_at = datetime('now')
     WHERE id = ?`,
  ).run(finalScore, teacherNote || null, params.id);

  const updated = rowToSubmission(db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id) as any);

  // Coach'u arka planda başlat.
  startCoach(params.id);

  return json({ submission: updated });
}
