import { db, rowToSubmission } from "@/lib/db";
import { json } from "@/lib/http";
import { requireAuth } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Giriş yapan öğrencinin kendi teslimleri (student_name eşleşmesine göre).
// Öğrenci olmayan (hoca) oturumda studentName yoktur → boş liste.
export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  if (!auth.studentName) return json([]);

  const rows = db
    .prepare("SELECT * FROM submissions WHERE student_name = ? ORDER BY created_at, id")
    .all(auth.studentName);
  return json(rows.map((r) => rowToSubmission(r as any)));
}
