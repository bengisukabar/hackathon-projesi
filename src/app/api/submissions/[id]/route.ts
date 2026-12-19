import { db, rowToSubmission } from "@/lib/db";
import { json, errorJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
  if (!row) return errorJson("Teslim bulunamadı.", 404);
  return json(rowToSubmission(row as any));
}
