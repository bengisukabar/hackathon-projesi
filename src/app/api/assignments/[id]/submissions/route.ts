import { db, rowToSubmission } from "@/lib/db";
import { json } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const rows = db
    .prepare("SELECT * FROM submissions WHERE assignment_id = ? ORDER BY created_at, id")
    .all(params.id);
  return json(rows.map((r) => rowToSubmission(r as any)));
}
