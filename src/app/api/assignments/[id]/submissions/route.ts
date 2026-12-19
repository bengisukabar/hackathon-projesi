import { db, rowToSubmission } from "@/lib/db";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const rows = db
    .prepare("SELECT * FROM submissions WHERE assignment_id = ? ORDER BY created_at, id")
    .all(params.id);
  return json(rows.map((r) => rowToSubmission(r as any)));
}
