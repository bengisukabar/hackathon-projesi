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
    <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-xs font-bold text-white">
            {openFlags.length}
          </span>
          <h2 className="text-sm font-bold text-rose-950 sm:text-base">
            Tutarlılık Uyarıları (Analyzer Denetimi)
          </h2>
        </div>
        {activeFlagId && (
          <button
            type="button"
            onClick={() => onSelectFlag(null)}
            className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Vurguyu Kaldır
          </button>
        )}
      </div>

      <p className="mt-1 text-xs text-rose-900/80">
        Bir uyarıya tıklayarak ilgili öğrenci satırlarını aşağıda vurgulayabilirsin.
      </p>

      <div className="mt-3 space-y-2.5">
        {flags.map((flag) => {
          const isSelected = activeFlagId === flag.id;
          return (
            <div
              key={flag.id}
              onClick={() => onSelectFlag(isSelected ? null : flag)}
              className={`cursor-pointer rounded-xl border p-3.5 transition ${
                flag.resolved
                  ? "border-slate-200 bg-white/70 opacity-65"
                  : isSelected
                    ? "border-rose-500 bg-white ring-2 ring-rose-300"
                    : "border-rose-200 bg-white hover:border-rose-400"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800"
                      title={flag.tag}
                    >
                      {tagLabel(flag.tag)}
                    </span>
                    {flag.studentNames.map((name, idx) => (
                      <span
                        key={`${name}-${idx}`}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800"
                      >
                        {name}: {flag.scores[idx] ?? "-"}
                      </span>
                    ))}
                    {flag.resolved && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        Çözüldü
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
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
                    className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    {resolvingId === flag.id ? "Kaydediliyor..." : "Çözüldü İşaretle"}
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
