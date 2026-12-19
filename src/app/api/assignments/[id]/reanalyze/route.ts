import { db } from "@/lib/db";
import { json, errorJson } from "@/lib/http";
import { runAnalyzerNow } from "@/agents/pipeline";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Analyzer'ı elle (hemen) tetikler.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const asg = db.prepare("SELECT id FROM assignments WHERE id = ?").get(params.id);
  if (!asg) return errorJson("Ödev bulunamadı.", 404);

  const graded = db
    .prepare("SELECT COUNT(*) AS c FROM submissions WHERE assignment_id = ? AND status = 'graded'")
    .get(params.id) as { c: number };
  if (!graded.c) {
    return errorJson("Analiz için değerlendirilmiş (graded) en az bir teslim gerekir.");
  }

  runAnalyzerNow(params.id);
  return json({ ok: true });
}
