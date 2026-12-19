import { db, rowToAssignment } from "@/lib/db";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const rows = db.prepare("SELECT * FROM assignments ORDER BY created_at, id").all();
  return json(rows.map((r) => rowToAssignment(r as any)));
}
