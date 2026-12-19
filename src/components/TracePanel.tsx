"use client";

import { useEffect, useRef, useState } from "react";
import type { AgentName, TraceEvent } from "@/lib/types";

interface TracePanelProps {
  traces: TraceEvent[];
  isLive: boolean;
  onClear?: () => void;
}

// Agent etiketleri — koyu terminal zemininde okunur açık tonlar.
const AGENT_META: Record<AgentName, { label: string; cls: string; dot: string }> = {
  grader: { label: "grader", cls: "text-[#8FABEA]", dot: "bg-[#8FABEA]" },
  analyzer: { label: "analyzer", cls: "text-[#DBA85A]", dot: "bg-[#DBA85A]" },
  coach: { label: "coach", cls: "text-[#72BE92]", dot: "bg-[#72BE92]" },
};

// Olay türü işaretçileri (emoji yerine mono glyph).
const KIND_MARK: Record<TraceEvent["kind"], string> = {
  thought: "~",
  tool_call: "▸",
  tool_result: "◂",
  final: "■",
  error: "!",
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "--:--:--";
  }
}

export function TracePanel({ traces, isLive, onClear }: TracePanelProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [traces.length]);

  return (
    <section className="overflow-hidden rounded-md border border-term-line bg-term font-mono text-stone-100">
      {/* Terminal başlık çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-term-line px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2 w-2">
            {isLive && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/70" />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                isLive ? "bg-emerald-400" : "bg-stone-600"
              }`}
            />
          </span>
          <span className="text-xs uppercase tracking-[0.18em] text-stone-400">
            canlı agent izleri
          </span>
          <span className="text-xs text-stone-500">· {traces.length} adım</span>
        </div>

        <div className="flex items-center gap-3 text-[11px]">
          <span className="hidden items-center gap-1 text-[#8FABEA] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8FABEA]" /> grader
          </span>
          <span className="hidden items-center gap-1 text-[#DBA85A] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DBA85A]" /> analyzer
          </span>
          <span className="hidden items-center gap-1 text-[#72BE92] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#72BE92]" /> coach
          </span>
          {onClear && traces.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="text-stone-400 underline-offset-2 hover:text-stone-100 hover:underline"
            >
              temizle
            </button>
          )}
        </div>
      </div>

      {/* Satır akışı */}
      <div
        ref={scrollRef}
        className="max-h-80 overflow-y-auto px-3 py-3 text-xs leading-relaxed lg:max-h-[32rem]"
      >
        {traces.length === 0 ? (
          <div className="px-1 py-10 text-center text-stone-500">
            <span className="text-stone-600">$</span> teslim gönderildiğinde{" "}
            <span className="text-[#8FABEA]">grader</span> ·{" "}
            <span className="text-[#DBA85A]">analyzer</span> ·{" "}
            <span className="text-[#72BE92]">coach</span> tool çağrıları burada
            canlı akar.
          </div>
        ) : (
          <ul className="space-y-0.5">
            {traces.map((t) => {
              const meta = AGENT_META[t.agentName] ?? AGENT_META.grader;
              const hasDetails = t.input !== undefined || t.output !== undefined;
              const isOpen = expandedId === t.id;
              const isError = t.status === "error" || t.kind === "error";

              return (
                <li key={`${t.id}-${t.createdAt}`}>
                  <button
                    type="button"
                    disabled={!hasDetails}
                    onClick={() => setExpandedId(isOpen ? null : t.id)}
                    className={`flex w-full items-start gap-2 rounded px-1 py-1 text-left ${
                      hasDetails
                        ? "cursor-pointer hover:bg-term-raised"
                        : "cursor-default"
                    }`}
                  >
                    <span className="shrink-0 tabular-nums text-stone-500">
                      {formatTime(t.createdAt)}
                    </span>
                    <span className={`w-16 shrink-0 ${meta.cls}`}>{meta.label}</span>
                    <span
                      className={`shrink-0 ${
                        isError ? "text-rose-400" : "text-stone-500"
                      }`}
                    >
                      {t.status === "running" ? (
                        <span className="inline-block h-3 w-3 animate-spin rounded-full border border-stone-500 border-t-transparent align-middle" />
                      ) : (
                        KIND_MARK[t.kind]
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      {t.toolName && (
                        <span className="text-stone-300">{t.toolName} </span>
                      )}
                      <span className={isError ? "text-rose-300" : "text-stone-200"}>
                        {t.summary}
                      </span>
                      {hasDetails && (
                        <span className="ml-2 text-[10px] text-stone-600">
                          [{isOpen ? "gizle" : "detay"}]
                        </span>
                      )}
                    </span>
                  </button>

                  {isOpen && hasDetails && (
                    <div className="ml-[4.75rem] mb-1 grid gap-2 border-l border-term-line pl-3 sm:grid-cols-2">
                      {t.input !== undefined && (
                        <div>
                          <div className="mb-1 text-[10px] uppercase tracking-wide text-stone-500">
                            input
                          </div>
                          <pre className="max-h-40 overflow-auto rounded bg-term-raised p-2 text-[11px] text-stone-300">
                            {JSON.stringify(t.input, null, 2)}
                          </pre>
                        </div>
                      )}
                      {t.output !== undefined && (
                        <div>
                          <div className="mb-1 text-[10px] uppercase tracking-wide text-stone-500">
                            output
                          </div>
                          <pre className="max-h-40 overflow-auto rounded bg-term-raised p-2 text-[11px] text-[#9FD4B4]">
                            {JSON.stringify(t.output, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
