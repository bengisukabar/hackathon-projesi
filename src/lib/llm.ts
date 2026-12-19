// Sağlayıcı-bağımsız LLM adapter (tool-calling).
// Sağlayıcı: Z.ai GLM — OpenAI uyumlu /chat/completions API.
//   LLM_API_KEY   (zorunlu, .env)
//   LLM_BASE_URL  (varsayılan: https://api.z.ai/api/paas/v4)
//   LLM_MODEL     (varsayılan: glm-4.6)
// Not: Sunucuda Next.js .env'i otomatik yükler; `npm run seed` (tsx) için
// aşağıdaki loadEnvFile() .env'i elle okur.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// ---------- .env yükleyici (yalnızca değişken tanımsızsa) ----------
export function loadEnvFile(): void {
  if (process.env.LLM_API_KEY) return; // Next.js zaten yüklediyse dokunma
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

const BASE_URL = process.env.LLM_BASE_URL || "https://api.z.ai/api/paas/v4";
const MODEL = process.env.LLM_MODEL || "glm-4.6";
const REQUEST_TIMEOUT_MS = 90_000;

// ---------- Mesaj / tool tipleri (OpenAI wire formatı) ----------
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
  raw: unknown;
}

export interface ChatParams {
  system: string;
  messages: LlmMessage[];
  tools?: LlmToolDef[];
  temperature?: number;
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

async function postChat(body: unknown): Promise<unknown> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new Error("LLM_API_KEY tanımlı değil (.env dosyasına ekleyin).");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`LLM isteği başarısız (${res.status}): ${errText.slice(0, 500)}`);
    }
    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

export const llm = {
  model: MODEL,

  /** Tek turlu sohbet çağrısı. Tool-calling destekler. */
  async chat(params: ChatParams): Promise<LlmResult> {
    const messages: LlmMessage[] = [
      { role: "system", content: params.system },
      ...params.messages,
    ];
    const body: Record<string, unknown> = {
      model: MODEL,
      messages,
      temperature: params.temperature ?? 0.2,
    };
    if (params.tools && params.tools.length > 0) {
      body.tools = params.tools;
      body.tool_choice = "auto";
    }

    // Geçici hatalarda bir kez yeniden dene.
    let data: any;
    try {
      data = await postChat(body);
    } catch (err) {
      data = await postChat(body).catch(() => {
        throw err;
      });
    }

    const message = data?.choices?.[0]?.message ?? {};
    const rawToolCalls: LlmToolCall[] = Array.isArray(message.tool_calls)
      ? message.tool_calls
      : [];
    const toolCalls: ParsedToolCall[] = rawToolCalls
      .filter((tc) => tc?.function?.name)
      .map((tc) => ({
        id: tc.id,
        name: tc.function.name,
        args: safeParseArgs(tc.function.arguments),
      }));

    return {
      text: typeof message.content === "string" ? message.content : "",
      toolCalls,
      raw: message,
    };
  },
};

export type Llm = typeof llm;
