import { db, rowToAssignment } from "@/lib/db";
import { json } from "@/lib/http";
import { requireAuth } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  const rows = db.prepare("SELECT * FROM assignments ORDER BY created_at, id").all();
  return json(rows.map((r) => rowToAssignment(r as any)));
}
