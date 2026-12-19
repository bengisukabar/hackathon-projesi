import { db, rowToAnalysis } from "@/lib/db";
import { json } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import type { ClassAnalysis } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const row = db
    .prepare("SELECT * FROM class_analysis WHERE assignment_id = ? ORDER BY id DESC LIMIT 1")
    .get(params.id);
  if (row) return json(rowToAnalysis(row as any));

  // Henüz analiz yoksa teslimlerden minimal bir özet üret (sahte veri değil, gerçek sayılar).
  const agg = db
    .prepare(
      "SELECT COUNT(*) AS c, AVG(grader_score) AS a FROM submissions WHERE assignment_id = ? AND status = 'graded'",
    )
    .get(params.id) as { c: number; a: number | null };

  const empty: ClassAnalysis = {
    assignmentId: params.id,
    updatedAt: new Date().toISOString(),
    submissionCount: agg.c ?? 0,
    averageScore: agg.a != null ? Math.round(agg.a) : 0,
    summary: "Henüz sınıf analizi oluşturulmadı.",
    clusters: [],
    flags: [],
    nextLesson: null,
  };
  return json(empty);
}
