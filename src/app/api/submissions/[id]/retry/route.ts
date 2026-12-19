import { db, rowToSubmission } from "@/lib/db";
import { json, errorJson } from "@/lib/http";
import { enqueueGrading } from "@/agents/pipeline";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Başarısız bir teslimi yeniden değerlendirme kuyruğuna alır.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
  if (!row) return errorJson("Teslim bulunamadı.", 404);
  const submission = rowToSubmission(row as any);

  if (submission.status !== "failed") {
    return errorJson("Yalnızca başarısız (failed) teslimler yeniden denenebilir.");
  }

  db.prepare("UPDATE submissions SET status = 'queued' WHERE id = ?").run(params.id);
  const updated = rowToSubmission(db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id) as any);

  enqueueGrading(params.id);

  return json({ submission: updated });
}
