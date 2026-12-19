import { db, rowToAssignment } from "@/lib/db";
import { json, errorJson } from "@/lib/http";
import { requireAuth } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  const row = db.prepare("SELECT * FROM assignments WHERE id = ?").get(params.id);
  if (!row) return errorJson("Ödev bulunamadı.", 404);
  return json(rowToAssignment(row as any));
}
