import { db, rowToCoach } from "@/lib/db";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const row = db.prepare("SELECT * FROM coach_feedback WHERE submission_id = ?").get(params.id);
  // null = henüz yok / onay bekliyor
  return json(row ? rowToCoach(row as any) : null);
}
