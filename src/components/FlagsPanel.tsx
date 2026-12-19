"use client";

import { useState } from "react";
import type { ConsistencyFlag } from "@/lib/types";
import { tagLabel } from "@/lib/labels";

interface FlagsPanelProps {
  flags: ConsistencyFlag[];
  activeFlagId: string | null;
  onSelectFlag: (flag: ConsistencyFlag | null) => void;
  onResolveFlag: (flagId: string) => Promise<void>;
}

export function FlagsPanel({
  flags,
  activeFlagId,
  onSelectFlag,
  onResolveFlag,
}: FlagsPanelProps) {
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const openFlags = flags.filter((f) => !f.resolved);

  if (flags.length === 0) {
    return null;
  }

  return (
    <section className="rounded-md border border-rose-300 bg-rose-50/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="font-serif text-lg font-semibold text-rose-900">
            Tutarlılık uyarıları
          </h2>
          <span className="font-mono text-xs text-rose-700">
            {openFlags.length} açık · Analyzer denetimi
          </span>
        </div>
        {activeFlagId && (
          <button
            type="button"
            onClick={() => onSelectFlag(null)}
            className="rounded-md border border-stone-300 bg-paper px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-stone-100"
          >
            Vurguyu kaldır
          </button>
        )}
      </div>

      <p className="mt-1 text-xs text-rose-800/80">
        Bir uyarıya tıklayarak ilgili öğrenci satırlarını aşağıda vurgulayabilirsin.
      </p>

      <div className="mt-3 space-y-2">
        {flags.map((flag) => {
          const isSelected = activeFlagId === flag.id;
          return (
            <div
              key={flag.id}
              onClick={() => onSelectFlag(isSelected ? null : flag)}
              className={`cursor-pointer rounded-md border bg-surface p-3.5 transition ${
                flag.resolved
                  ? "border-stone-200 opacity-60"
                  : isSelected
                    ? "border-rose-500 ring-1 ring-rose-400"
                    : "border-rose-200 hover:border-rose-400"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-rose-800" title={flag.tag}>
                      {tagLabel(flag.tag)}
                    </span>
                    {flag.studentNames.map((name, idx) => (
                      <span
                        key={`${name}-${idx}`}
                        className="font-mono text-xs text-stone-600"
                      >
                        {name} {flag.scores[idx] ?? "-"}
                      </span>
                    ))}
                    {flag.resolved && (
                      <span className="rounded border border-coach/30 bg-coach/10 px-1.5 py-0.5 text-xs font-medium text-coach">
                        çözüldü
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-stone-700">
                    {flag.message}
                  </p>
                </div>

                {!flag.resolved && (
                  <button
                    type="button"
                    disabled={resolvingId === flag.id}
                    onClick={async (e) => {
                      e.stopPropagation();
                      setResolvingId(flag.id);
                      try {
                        await onResolveFlag(flag.id);
                      } finally {
                        setResolvingId(null);
                      }
                    }}
                    className="shrink-0 rounded-md border border-rose-300 bg-paper px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    {resolvingId === flag.id ? "Kaydediliyor…" : "Çözüldü işaretle"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
