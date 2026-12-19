"use client";

import { useState } from "react";
import type { CoachFeedback, CoachHint } from "@/lib/types";

interface CoachPanelProps {
  feedback: CoachFeedback;
}

const HINT_META: Record<CoachHint["level"], { title: string; badge: string }> = {
  1: {
    title: "1. İpucu — Yönlendirici Soru",
    badge: "bg-sky-100 text-sky-800",
  },
  2: {
    title: "2. İpucu — Nereye Bakmalısın?",
    badge: "bg-amber-100 text-amber-800",
  },
  3: {
    title: "3. İpucu — Çözüme Çok Yakın",
    badge: "bg-emerald-100 text-emerald-800",
  },
};

export function CoachPanel({ feedback }: CoachPanelProps) {
  const sortedHints = [...feedback.hints].sort((a, b) => a.level - b.level);
  const [revealedCount, setRevealedCount] = useState<number>(
    sortedHints.length > 0 ? 1 : 0
  );

  const hasMoreHints = revealedCount < sortedHints.length;

  return (
    <div className="space-y-5">
      {/* Koç Özeti */}
      <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
            Coach Agent
          </span>
          <span className="text-xs font-medium text-emerald-800">
            Kişiselleştirilmiş Socratic Geri Bildirim
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-800 sm:text-base">
          {feedback.summary}
        </p>
      </section>

      {/* Güçlü Yanlar & Puan Neden Kırıldı */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-800 sm:text-base">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-xs">
              ✓
            </span>
            Güçlü Yanların
          </h3>
          {feedback.strengths.length > 0 ? (
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {feedback.strengths.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl bg-emerald-50/60 px-3 py-2"
                >
                  <span className="mt-0.5 font-bold text-emerald-600">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              Öne çıkan güçlü yan belirtilmedi.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-sm font-bold text-rose-800 sm:text-base">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 text-xs">
              !
            </span>
            Puan Neden Kırıldı?
          </h3>
          {feedback.whyPointsLost.length > 0 ? (
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {feedback.whyPointsLost.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl bg-rose-50/60 px-3 py-2"
                >
                  <span className="mt-0.5 font-bold text-rose-600">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-xl bg-emerald-50/60 px-3 py-2 text-xs font-medium text-emerald-800 sm:text-sm">
              Puan kaybı yok, tüm kriterleri eksiksiz karşıladın!
            </p>
          )}
        </section>
      </div>

      {/* Kademeli Socratic İpuçları (1 -> 2 -> 3) */}
      {sortedHints.length > 0 && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                Adım Adım İpuçları
              </h3>
              <p className="text-xs text-slate-500">
                Çözümü doğrudan vermek yerine kendi başına bulman için kademeli ipuçları.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              {revealedCount} / {sortedHints.length} açık
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {sortedHints.slice(0, revealedCount).map((hint) => {
              const meta = HINT_META[hint.level] ?? HINT_META[1];
              return (
                <div
                  key={hint.level}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <span
                    className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
                  >
                    {meta.title}
                  </span>
                  <p className="mt-2 text-xs leading-relaxed text-slate-800 sm:text-sm">
                    {hint.text}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {hasMoreHints ? (
              <button
                type="button"
                onClick={() =>
                  setRevealedCount((c) => Math.min(sortedHints.length, c + 1))
                }
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:text-sm"
              >
                Bir ipucu daha ({revealedCount + 1}/{sortedHints.length})
              </button>
            ) : (
              <span className="text-xs font-medium text-emerald-700">
                Tüm ipuçları açıldı. Şimdi kodunu kendin düzenlemeyi dene!
              </span>
            )}

            {revealedCount > 1 && (
              <button
                type="button"
                onClick={() => setRevealedCount(1)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                İpuçlarını sıfırla
              </button>
            )}
          </div>
        </section>
      )}

      {/* Pratik Görevi Kartı */}
      {feedback.practiceTask && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
              Pratik Görevi
            </span>
          </div>
          <h3 className="mt-2.5 text-sm font-bold text-slate-900 sm:text-base">
            {feedback.practiceTask.title}
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {feedback.practiceTask.description}
          </p>

          {feedback.practiceTask.starterCode && (
            <div className="mt-3">
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Başlangıç Kodu
              </div>
              <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
                {feedback.practiceTask.starterCode}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
