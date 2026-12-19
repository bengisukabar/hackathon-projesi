import { db, rowToTrace } from "@/lib/db";
import { json } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const url = new URL(req.url);
  const submissionId = url.searchParams.get("submissionId");
  const agent = url.searchParams.get("agent");

  const where: string[] = [];
  const args: unknown[] = [];
  if (submissionId) {
    where.push("submission_id = ?");
    args.push(submissionId);
  }
  if (agent) {
    where.push("agent_name = ?");
    args.push(agent);
  }
  const sql =
    "SELECT * FROM agent_traces" +
    (where.length ? ` WHERE ${where.join(" AND ")}` : "") +
    " ORDER BY id";
  const rows = db.prepare(sql).all(...args);
  return json(rows.map((r) => rowToTrace(r as any)));
}
