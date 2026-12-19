import { json } from "@/lib/http";
import { getSessionUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Giriş varsa SessionUser, yoksa null (herkese açık; hata fırlatmaz).
export async function GET(req: Request) {
  const user = await getSessionUser(req);
  return json(user ?? null);
}
