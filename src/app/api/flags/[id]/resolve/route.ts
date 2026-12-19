import { db, fromJson, toJson } from "@/lib/db";
import { json } from "@/lib/http";
import { requireRole } from "@/lib/auth";
import type { ClassAnalysis } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Flag'ler class_analysis.data JSON'u içinde yaşar. İlgili flag'i resolved=true yapar.
// Analyzer yeniden çalıştığında resolved flag'leri (aynı set) yeniden açmaz.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const flagId = params.id;
  const row = db
    .prepare("SELECT * FROM class_analysis WHERE data LIKE ? ORDER BY id DESC LIMIT 1")
    .get(`%"${flagId}"%`) as { id: number; data: string } | undefined;

  if (row) {
    const analysis = fromJson<ClassAnalysis | null>(row.data, null);
    if (analysis?.flags) {
      let changed = false;
      for (const f of analysis.flags) {
        if (f.id === flagId && !f.resolved) {
          f.resolved = true;
          changed = true;
        }
      }
      if (changed) {
        db.prepare("UPDATE class_analysis SET data = ? WHERE id = ?").run(toJson(analysis), row.id);
      }
    }
  }

  return json({ ok: true });
}
