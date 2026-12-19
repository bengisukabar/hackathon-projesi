// Sağlayıcı-bağımsız LLM adapter (tool-calling).
// Sağlayıcı: Anthropic Claude — resmi @anthropic-ai/sdk, Messages API.
//   ANTHROPIC_API_KEY  (zorunlu, .env)
//   LLM_MODEL          (varsayılan: claude-haiku-5-5)
// Dışa açılan arayüz — chat({system, messages, tools}) → {text, toolCalls, raw} —
// provider-bağımsızdır; runner ve agent'lar OpenAI-benzeri nötr mesaj formatını
// kullanmaya devam eder, Anthropic'e özgü tool_use/tool_result dönüşümü burada yapılır.
// Not: Sunucuda Next.js .env'i otomatik yükler; `npm run seed` (tsx) için
// aşağıdaki loadEnvFile() .env'i elle okur.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";

// ---------- .env yükleyici (yalnızca değişken tanımsızsa) ----------
export function loadEnvFile(): void {
  if (process.env.ANTHROPIC_API_KEY) return; // Next.js zaten yüklediyse dokunma
  const path = join(process.cwd(), ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnvFile();

const MODEL = process.env.LLM_MODEL || "claude-haiku-5-5";
// Yanıt başına üst sınır. Bu bir tavan, harcama değil: model ne kadar yazarsa
// o kadar ödenir. Analyzer/Coach tek JSON'da çok alan ürettiğinden 1024 çok düşüktü
// (JSON yarıda kesilip boş geliyordu); 4096 güvenli pay bırakır.
const MAX_TOKENS = 4096;
const MAX_RETRIES = 2; // 429/529/5xx'te en fazla 2 yeniden deneme (SDK üstel backoff)

// ---------- Mesaj / tool tipleri (nötr, OpenAI-benzeri wire formatı) ----------
export interface LlmToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string }; // arguments: JSON string
}

export interface LlmMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: LlmToolCall[];
  tool_call_id?: string; // role === "tool" için
}

export interface LlmToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>; // JSON Schema
  };
}

// Runner'ın kullandığı normalize edilmiş çağrı
export interface ParsedToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LlmResult {
  text: string;
  toolCalls: ParsedToolCall[];
  stopReason: string | null; // "end_turn" | "tool_use" | "max_tokens" | ...
  raw: unknown;
}

export interface ChatParams {
  system: string;
  messages: LlmMessage[];
  tools?: LlmToolDef[];
  temperature?: number; // arayüz uyumluluğu için korunur; Anthropic'e gönderilmez
}

function safeParseArgs(text: string): Record<string, unknown> {
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

// HTTP durumuna göre anlaşılır Türkçe mesaj.
function friendlyMessage(status?: number): string {
  if (status === 429) {
    return "AI servisine ulaşılamadı: bakiye veya hız limiti sorunu (429). Lütfen Anthropic bakiyenizi/limitinizi kontrol edin.";
  }
  if (status === 529) {
    return "AI servisi geçici olarak aşırı yüklü (529). Lütfen biraz sonra tekrar deneyin.";
  }
  if (status != null && status >= 500) {
    return `AI servisine ulaşılamadı: sağlayıcı geçici hatası (${status}).`;
  }
  if (status === 401 || status === 403) {
    return `AI isteği reddedildi: kimlik doğrulama hatası (${status}). ANTHROPIC_API_KEY'i kontrol edin.`;
  }
  if (status === 404) {
    return `AI isteği başarısız (404): model bulunamadı. LLM_MODEL (${MODEL}) geçerli bir Claude model kimliği mi?`;
  }
  if (status != null) return `AI isteği başarısız (${status}).`;
  return "AI servisine ulaşılamadı: ağ hatası veya zaman aşımı.";
}

// ---------- Nötr format → Anthropic dönüşümleri ----------

function toAnthropicTools(tools?: LlmToolDef[]): Anthropic.Tool[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  return tools.map((t) => ({
    name: t.function.name,
    description: t.function.description,
    input_schema: t.function.parameters as Anthropic.Tool.InputSchema,
  }));
}

/**
 * Nötr LlmMessage dizisini Anthropic Messages formatına çevirir.
 * - `assistant` mesajı: varsa text bloğu + her tool_call için `tool_use` bloğu.
 * - Art arda gelen `tool` mesajları tek bir `user` mesajında `tool_result` bloklarına toplanır
 *   (Anthropic, tool sonuçlarını izleyen tek user turunda bekler).
 */
function toAnthropicMessages(messages: LlmMessage[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  let pendingToolResults: Anthropic.ToolResultBlockParam[] = [];

  const flushToolResults = () => {
    if (pendingToolResults.length > 0) {
      out.push({ role: "user", content: pendingToolResults });
      pendingToolResults = [];
    }
  };

  for (const m of messages) {
    if (m.role === "tool") {
      pendingToolResults.push({
        type: "tool_result",
        tool_use_id: m.tool_call_id ?? "",
        content: m.content ?? "",
      });
      continue;
    }

    flushToolResults();

    if (m.role === "system") {
      // Sistem istemi üst düzey parametreyle geçilir; mesaj dizisinde beklenmez.
      continue;
    }

    if (m.role === "user") {
      out.push({ role: "user", content: m.content ?? "" });
      continue;
    }

    // assistant
    const blocks: Anthropic.ContentBlockParam[] = [];
    if (m.content && m.content.trim()) {
      blocks.push({ type: "text", text: m.content });
    }
    for (const tc of m.tool_calls ?? []) {
      blocks.push({
        type: "tool_use",
        id: tc.id,
        name: tc.function.name,
        input: safeParseArgs(tc.function.arguments),
      });
    }
    if (blocks.length === 0) blocks.push({ type: "text", text: "(devam)" });
    out.push({ role: "assistant", content: blocks });
  }

  flushToolResults();
  return out;
}

// Tek istemci; SDK 429/529/5xx'i üstel backoff ile MAX_RETRIES kez yeniden dener.
let clientSingleton: Anthropic | null = null;
function getClient(): Anthropic {
  if (clientSingleton) return clientSingleton;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY tanımlı değil (.env dosyasına ekleyin).");
  }
  clientSingleton = new Anthropic({ apiKey, maxRetries: MAX_RETRIES });
  return clientSingleton;
}

export const llm = {
  model: MODEL,

  /** Tek turlu sohbet çağrısı. Tool-calling destekler. */
  async chat(params: ChatParams): Promise<LlmResult> {
    const client = getClient();

    let response: Anthropic.Message;
    try {
      response = await client.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: params.system,
        messages: toAnthropicMessages(params.messages),
        ...(toAnthropicTools(params.tools)
          ? { tools: toAnthropicTools(params.tools) }
          : {}),
      });
    } catch (err) {
      const status = err instanceof Anthropic.APIError ? err.status : undefined;
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`${friendlyMessage(status)} Ayrıntı: ${detail}`.slice(0, 500));
    }

    // Anthropic içerik bloklarını nötr formata çevir.
    let text = "";
    const toolCalls: ParsedToolCall[] = [];
    const rawToolCalls: LlmToolCall[] = [];

    for (const block of response.content) {
      if (block.type === "text") {
        text += block.text;
      } else if (block.type === "tool_use") {
        const args = (block.input ?? {}) as Record<string, unknown>;
        toolCalls.push({ id: block.id, name: block.name, args });
        rawToolCalls.push({
          id: block.id,
          type: "function",
          function: { name: block.name, arguments: JSON.stringify(args) },
        });
      }
    }

    // raw.tool_calls, runner'ın asistan mesajını geçmişe eklemesi için OpenAI şeklinde tutulur.
    return {
      text,
      toolCalls,
      stopReason: response.stop_reason ?? null,
      raw: { tool_calls: rawToolCalls.length > 0 ? rawToolCalls : undefined },
    };
  },
};

export type Llm = typeof llm;
