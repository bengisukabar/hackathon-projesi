import { db, rowToCoach } from "@/lib/db";
import { json, errorJson } from "@/lib/http";
import { requireAuth, canAccessStudentData, authError } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  // Önce teslimin sahibini bul (yetki için).
  const sub = db
    .prepare("SELECT student_name FROM submissions WHERE id = ?")
    .get(params.id) as { student_name: string } | undefined;
  if (!sub) return errorJson("Teslim bulunamadı.", 404);
  if (!canAccessStudentData(auth, sub.student_name)) {
    return authError("Bu teslime erişim yetkiniz yok.", 403);
  }

  const row = db.prepare("SELECT * FROM coach_feedback WHERE submission_id = ?").get(params.id);
  // null = henüz yok / onay bekliyor
  return json(row ? rowToCoach(row as any) : null);
}
