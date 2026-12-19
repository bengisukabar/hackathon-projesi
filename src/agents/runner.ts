// Ortak agent loop. Grader / Analyzer / Coach bunu kullanır.
// - LLM'den yanıt al → metin varsa 'thought' trace'i yaz.
// - Her tool çağrısı → 'tool_call' trace'i → handler → 'tool_result' trace'i.
// - 'finish' tool'u (hatasız) çağrıldıysa veya tool çağrısı yoksa → 'final' trace'i → çık.
// - Handler hata fırlatırsa, hata mesajı tool sonucu olarak LLM'e geri verilir (agent düzeltebilir).
// - Tool sonucu LLM'e verilmeden önce 6KB ile kırpılır.
// - maxSteps (agent başına varsayılan 12) aşılırsa 'error' trace'i yazılıp hata fırlatılır.
import { db, toJson, rowToTrace } from "@/lib/db";
import { llm } from "@/lib/llm";
import type { LlmMessage, LlmToolDef } from "@/lib/llm";
import type { AgentName, TraceEvent, TraceKind, TraceStatus } from "@/lib/types";

const MAX_TOOL_RESULT_BYTES = 6 * 1024; // LLM'e verilen tool sonucu kırpması

// ---------- Trace yazıcı ----------
export interface TraceInput {
  submissionId: string | null;
  assignmentId: string;
  agentName: AgentName;
  kind: TraceKind;
  status: TraceStatus;
  summary: string;
  toolName?: string;
  input?: unknown;
  output?: unknown;
}

const insertTraceStmt = db.prepare(`
  INSERT INTO agent_traces
    (submission_id, assignment_id, agent_name, kind, tool_name, status, summary, input, output)
  VALUES
    (@submission_id, @assignment_id, @agent_name, @kind, @tool_name, @status, @summary, @input, @output)
`);
const getTraceStmt = db.prepare(`SELECT * FROM agent_traces WHERE id = ?`);

export function writeTrace(t: TraceInput): TraceEvent {
  const info = insertTraceStmt.run({
    submission_id: t.submissionId,
    assignment_id: t.assignmentId,
    agent_name: t.agentName,
    kind: t.kind,
    tool_name: t.toolName ?? null,
    status: t.status,
    summary: t.summary,
    input: t.input === undefined ? null : toJson(t.input),
    output: t.output === undefined ? null : toJson(t.output),
  });
  return rowToTrace(getTraceStmt.get(info.lastInsertRowid) as any);
}

// ---------- Handler sözleşmesi ----------
export interface ToolHandlerResult {
  result: unknown; // LLM'e dönecek sonuç (6KB'a kırpılır)
  summary: string; // UI'da görünecek kısa Türkçe özet
}

export type ToolHandler = (
  args: Record<string, unknown>,
) => Promise<ToolHandlerResult> | ToolHandlerResult;

export interface RunAgentOptions {
  agentName: AgentName;
  assignmentId: string;
  submissionId: string | null;
  system: string;
  userMessage: string;
  tools: LlmToolDef[];
  handlers: Record<string, ToolHandler>;
  maxSteps?: number;
}

function trim(text: string, maxBytes = MAX_TOOL_RESULT_BYTES): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  // Byte sınırına göre kes (UTF-8 güvenli için fazladan pay bırak).
  return text.slice(0, maxBytes) + "\n…[kırpıldı]";
}

/**
 * Agent'ı tool-calling döngüsünde çalıştırır.
 * `finish` handler'ı hatasız dönerse onun `result`'ını döndürür;
 * model tool çağırmadan biterse son metni döndürür.
 */
export async function runAgent(opts: RunAgentOptions): Promise<unknown> {
  const { agentName, assignmentId, submissionId, system, tools, handlers } = opts;
  const maxSteps = opts.maxSteps ?? 12;
  const base = { submissionId, assignmentId, agentName };

  const messages: LlmMessage[] = [{ role: "user", content: opts.userMessage }];

  for (let step = 0; step < maxSteps; step++) {
    const resp = await llm.chat({ system, messages, tools });

    // Yanıt token sınırına takıldıysa çıktı (çoğunlukla tool JSON'u) yarıda
    // kesilmiş olur; sessizce boş kaydetmek yerine açıkça hata ver.
    if (resp.stopReason === "max_tokens") {
      writeTrace({
        ...base,
        kind: "error",
        status: "error",
        summary: "Yanıt token sınırına (max_tokens) takıldı; çıktı yarıda kesildi.",
      });
      throw new Error(
        `Agent '${agentName}' yanıtı max_tokens sınırına takıldı; MAX_TOKENS artırılmalı.`,
      );
    }

    if (resp.text && resp.text.trim()) {
      writeTrace({
        ...base,
        kind: "thought",
        status: "ok",
        summary: resp.text.trim().slice(0, 160),
      });
    }

    // Asistan mesajını (tool çağrılarıyla birlikte) geçmişe ekle.
    messages.push({
      role: "assistant",
      content: resp.text || null,
      tool_calls: (resp.raw as any)?.tool_calls,
    });

    // Tool çağrısı yoksa → final.
    if (resp.toolCalls.length === 0) {
      writeTrace({
        ...base,
        kind: "final",
        status: "ok",
        summary: resp.text?.trim().slice(0, 160) || "Tamamlandı.",
      });
      return resp.text;
    }

    for (const call of resp.toolCalls) {
      const handler = handlers[call.name];

      // Bilinmeyen tool → hata olarak geri besle.
      if (!handler) {
        const errMsg = `Bilinmeyen tool: ${call.name}`;
        writeTrace({
          ...base,
          kind: "tool_result",
          toolName: call.name,
          status: "error",
          summary: `Hata: ${errMsg}`,
          input: call.args,
          output: { error: errMsg },
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ error: errMsg }),
        });
        continue;
      }

      const isFinish = call.name === "finish";

      // finish dışındaki tool'lar için önce 'running' tool_call trace'i.
      if (!isFinish) {
        writeTrace({
          ...base,
          kind: "tool_call",
          toolName: call.name,
          status: "running",
          summary: `${call.name} çağrılıyor…`,
          input: call.args,
        });
      }

      try {
        const { result, summary } = await handler(call.args);
        const resultText = trim(
          typeof result === "string" ? result : JSON.stringify(result ?? null),
        );

        if (isFinish) {
          // Başarılı finish → final trace'i ve çıkış.
          writeTrace({
            ...base,
            kind: "final",
            status: "ok",
            summary,
            input: call.args,
            output: result,
          });
          messages.push({
            role: "tool",
            tool_call_id: call.id,
            content: resultText,
          });
          return result;
        }

        writeTrace({
          ...base,
          kind: "tool_result",
          toolName: call.name,
          status: "ok",
          summary,
          output: result,
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: resultText,
        });
      } catch (err) {
        // Handler hatası → LLM'e geri besle, agent düzeltsin.
        const errMsg = err instanceof Error ? err.message : String(err);
        writeTrace({
          ...base,
          kind: "tool_result",
          toolName: call.name,
          status: "error",
          summary: `Hata: ${errMsg}`.slice(0, 160),
          input: call.args,
          output: { error: errMsg },
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ error: errMsg }),
        });
      }
    }
  }

  // maxSteps aşıldı.
  writeTrace({
    ...base,
    kind: "error",
    status: "error",
    summary: `Adım sınırı (${maxSteps}) aşıldı, agent tamamlanamadı.`,
  });
  throw new Error(`Agent '${agentName}' ${maxSteps} adımda tamamlanamadı.`);
}
