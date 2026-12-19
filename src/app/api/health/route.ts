import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { db } from "@/lib/db";
import { llm } from "@/lib/llm";
import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);
const CMD_TIMEOUT = 5000;

// Sağlık kontrolü: DB, Docker, sandbox imajı ve LLM yapılandırması.
// LLM anahtarı ASLA döndürülmez; yalnızca var/yok bilgisi.
export async function GET() {
  // DB
  let dbOk = false;
  let dbDetail: string | undefined;
  try {
    db.prepare("SELECT 1 AS x").get();
    dbOk = true;
  } catch (err) {
    dbDetail = err instanceof Error ? err.message : String(err);
  }

  const image = process.env.SANDBOX_IMAGE || "grader-python";

  // Docker daemon
  let dockerOk = false;
  let dockerDetail: string | undefined;
  try {
    await execFileAsync("docker", ["info"], { timeout: CMD_TIMEOUT, windowsHide: true });
    dockerOk = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    dockerDetail = /ENOENT|not found/i.test(msg)
      ? "Docker kurulu değil veya PATH'te yok."
      : "Docker daemon yanıt vermedi.";
  }

  // Sandbox imajı (yalnızca docker varsa)
  let imageOk = false;
  if (dockerOk) {
    try {
      await execFileAsync("docker", ["image", "inspect", image], {
        timeout: CMD_TIMEOUT,
        windowsHide: true,
      });
      imageOk = true;
    } catch {
      imageOk = false;
    }
  }

  const llmConfigured = Boolean(process.env.LLM_API_KEY);

  const ready = dbOk && dockerOk && imageOk && llmConfigured;

  return json({
    status: dbOk ? "ok" : "error",
    ready, // tüm pipeline hazır mı (DB + Docker + imaj + LLM anahtarı)
    time: new Date().toISOString(),
    db: { ok: dbOk, ...(dbDetail ? { detail: dbDetail } : {}) },
    docker: { ok: dockerOk, ...(dockerDetail ? { detail: dockerDetail } : {}) },
    sandboxImage: { name: image, present: imageOk },
    llm: {
      configured: llmConfigured, // anahtarın kendisi DÖNDÜRÜLMEZ
      baseUrl: process.env.LLM_BASE_URL || "https://api.z.ai/api/paas/v4",
      model: llm.model,
    },
  });
}
