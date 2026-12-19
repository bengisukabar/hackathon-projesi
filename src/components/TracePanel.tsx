"use client";

import { useEffect, useRef, useState } from "react";
import type { AgentName, TraceEvent } from "@/lib/types";

interface TracePanelProps {
  traces: TraceEvent[];
  isLive: boolean;
  onClear?: () => void;
}

const AGENT_META: Record<
  AgentName,
  { label: string; badge: string; dot: string; border: string }
> = {
  grader: {
    label: "Grader",
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    dot: "bg-indigo-500",
    border: "border-l-indigo-500",
  },
  analyzer: {
    label: "Analyzer",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
    border: "border-l-amber-500",
  },
  coach: {
    label: "Coach",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dot: "bg-emerald-500",
    border: "border-l-emerald-500",
  },
};

const KIND_ICON: Record<TraceEvent["kind"], string> = {
  thought: "💭",
  tool_call: "⚙️",
  tool_result: "📦",
  final: "✅",
  error: "⚠️",
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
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
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            {isLive && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                isLive ? "bg-emerald-500" : "bg-slate-300"
              }`}
            />
          </span>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            Canlı Agent İzleri
          </h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {traces.length} adım
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="hidden items-center gap-1 text-indigo-700 sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-indigo-500" /> Grader
          </span>
          <span className="hidden items-center gap-1 text-amber-700 sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Analyzer
          </span>
          <span className="hidden items-center gap-1 text-emerald-700 sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Coach
          </span>
          {onClear && traces.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Temizle
            </button>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="max-h-80 overflow-y-auto p-3 sm:p-4">
        {traces.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-500 sm:text-sm">
            Yeni bir teslim gönderdiğinde veya bir notu onayladığında{" "}
            <span className="font-semibold text-slate-700">Grader</span>,{" "}
            <span className="font-semibold text-slate-700">Analyzer</span> ve{" "}
            <span className="font-semibold text-slate-700">Coach</span>{" "}
            agent&apos;larının tüm tool çağrıları burada canlı akacak.
          </div>
        ) : (
          <ul className="space-y-2">
            {traces.map((t) => {
              const meta = AGENT_META[t.agentName] ?? AGENT_META.grader;
              const hasDetails =
                t.input !== undefined || t.output !== undefined;
              const isOpen = expandedId === t.id;

              return (
                <li
                  key={`${t.id}-${t.createdAt}`}
                  className={`rounded-xl border border-slate-200 border-l-4 ${meta.border} bg-slate-50/60 transition hover:bg-slate-50`}
                >
                  <button
                    type="button"
                    disabled={!hasDetails}
                    onClick={() => setExpandedId(isOpen ? null : t.id)}
                    className={`flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left ${
                      hasDetails ? "cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span className="mt-0.5 text-sm" aria-hidden>
                        {t.status === "running" ? (
                          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                        ) : (
                          KIND_ICON[t.kind]
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                          {t.toolName && (
                            <code className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                              {t.toolName}
                            </code>
                          )}
                          {t.status === "error" && (
                            <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              Hata
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-800 sm:text-sm">
                          {t.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-[11px] text-slate-400">
                      <span>{formatTime(t.createdAt)}</span>
                      {hasDetails && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-500 ring-1 ring-slate-200">
                          {isOpen ? "Gizle" : "Detay"}
                        </span>
                      )}
                    </div>
                  </button>

                  {isOpen && hasDetails && (
                    <div className="grid gap-2 border-t border-slate-200/80 bg-white px-3 py-2.5 text-xs sm:grid-cols-2">
                      {t.input !== undefined && (
                        <div>
                          <div className="mb-1 font-semibold text-slate-500">
                            Input
                          </div>
                          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100">
                            {JSON.stringify(t.input, null, 2)}
                          </pre>
                        </div>
                      )}
                      {t.output !== undefined && (
                        <div>
                          <div className="mb-1 font-semibold text-slate-500">
                            Output
                          </div>
                          <pre className="max-h-40 overflow-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-200">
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
