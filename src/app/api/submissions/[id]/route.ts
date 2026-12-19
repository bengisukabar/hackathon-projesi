import { db, rowToSubmission } from "@/lib/db";
import { json, errorJson } from "@/lib/http";
import { requireAuth, canAccessStudentData, authError } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
  if (!row) return errorJson("Teslim bulunamadı.", 404);
  const submission = rowToSubmission(row as any);

  // Öğrenci yalnızca kendi teslimini görebilir; hoca hepsini.
  if (!canAccessStudentData(auth, submission.studentName)) {
    return authError("Bu teslime erişim yetkiniz yok.", 403);
  }
  return json(submission);
}
