import { db, rowToTrace } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import type { TraceEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POLL_MS = 500;
const PING_EVERY = 20; // ~10 sn'de bir yorum satırı (bağlantıyı canlı tutar)

// Canlı agent izleri (SSE). agent_traces'ten yeni satırları 500 ms'de bir gönderir.
// Filtre: submissionId verilirse ona göre; yoksa assignmentId'ye göre (analyzer trace'leri dahil).
// EventSource same-origin cookie gönderdiği için oturum doğrulaması burada da çalışır.
export async function GET(req: Request) {
  const auth = await requireRole(req, "teacher");
  if (auth instanceof Response) return auth;

  const url = new URL(req.url);
  const submissionId = url.searchParams.get("submissionId");
  const assignmentId = url.searchParams.get("assignmentId");

  let sql: string;
  let key: string;
  if (submissionId) {
    sql = "SELECT * FROM agent_traces WHERE submission_id = ? AND id > ? ORDER BY id";
    key = submissionId;
  } else if (assignmentId) {
    sql = "SELECT * FROM agent_traces WHERE assignment_id = ? AND id > ? ORDER BY id";
    key = assignmentId;
  } else {
    return new Response(JSON.stringify({ error: "submissionId veya assignmentId gerekli." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const stmt = db.prepare(sql);
  const encoder = new TextEncoder();
  let lastId = 0;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      let ticks = 0;
      const poll = () => {
        if (closed) return;
        try {
          const rows = stmt.all(key, lastId) as any[];
          for (const r of rows) {
            const trace: TraceEvent = rowToTrace(r);
            lastId = trace.id;
            send("trace", trace);
            // final / error → o agent için done.
            if (trace.kind === "final" || trace.kind === "error") {
              send("done", { agentName: trace.agentName });
            }
          }
          if (++ticks % PING_EVERY === 0 && !closed) {
            controller.enqueue(encoder.encode(`: ping\n\n`));
          }
        } catch {
          // DB geçici hatası → bir sonraki tick'te tekrar denenir.
        }
      };

      // Açılışta mevcut geçmişi bir kez gönder, sonra poll'a geç.
      poll();
      const timer = setInterval(poll, POLL_MS);

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          /* zaten kapalı */
        }
      };
      req.signal.addEventListener("abort", close);
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // nginx buffering kapat
    },
  });
}
