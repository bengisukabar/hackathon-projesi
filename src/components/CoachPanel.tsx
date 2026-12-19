"use client";

import { useState } from "react";
import type { CoachFeedback, CoachHint } from "@/lib/types";

interface CoachPanelProps {
  feedback: CoachFeedback;
}

const HINT_META: Record<CoachHint["level"], { title: string; tag: string }> = {
  1: {
    title: "1. ipucu — yönlendirici soru",
    tag: "border-stone-300 bg-paper text-stone-600",
  },
  2: {
    title: "2. ipucu — nereye bakmalısın?",
    tag: "border-analyzer/30 bg-analyzer/10 text-analyzer",
  },
  3: {
    title: "3. ipucu — çözüme çok yakın",
    tag: "border-coach/30 bg-coach/10 text-coach",
  },
};

export function CoachPanel({ feedback }: CoachPanelProps) {
  const sortedHints = [...feedback.hints].sort((a, b) => a.level - b.level);
  const [revealedCount, setRevealedCount] = useState<number>(
    sortedHints.length > 0 ? 1 : 0
  );

  const hasMoreHints = revealedCount < sortedHints.length;

  return (
    <div className="space-y-6">
      {/* Koç Özeti */}
      <section className="rounded-md border border-stone-300 bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-coach/30 bg-coach/10 px-2 py-0.5 text-xs font-medium text-coach">
            Coach
          </span>
          <span className="text-xs text-stone-500">
            Kişiselleştirilmiş Socratic geri bildirim
          </span>
        </div>
        <p className="mt-3 font-serif text-lg leading-relaxed text-stone-800">
          {feedback.summary}
        </p>
      </section>

      {/* Güçlü Yanlar & Puan Neden Kırıldı */}
      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h3 className="border-b border-stone-300 pb-2 font-serif text-base font-semibold text-coach">
            Güçlü yanların
          </h3>
          {feedback.strengths.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-stone-700">
              {feedback.strengths.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-coach" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-stone-500">
              Öne çıkan güçlü yan belirtilmedi.
            </p>
          )}
        </section>

        <section>
          <h3 className="border-b border-stone-300 pb-2 font-serif text-base font-semibold text-rose-800">
            Puan neden kırıldı?
          </h3>
          {feedback.whyPointsLost.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-stone-700">
              {feedback.whyPointsLost.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-rose-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm font-medium text-coach">
              Puan kaybı yok, tüm kriterleri eksiksiz karşıladın.
            </p>
          )}
        </section>
      </div>

      {/* Kademeli Socratic İpuçları (1 -> 2 -> 3) */}
      {sortedHints.length > 0 && (
        <section className="rounded-md border border-stone-300 bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-300 pb-2">
            <div>
              <h3 className="font-serif text-base font-semibold text-stone-900">
                Adım adım ipuçları
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                Çözümü doğrudan vermek yerine kendi başına bulman için kademeli ipuçları.
              </p>
            </div>
            <span className="font-mono text-xs text-stone-500">
              {revealedCount}/{sortedHints.length} açık
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {sortedHints.slice(0, revealedCount).map((hint) => {
              const meta = HINT_META[hint.level] ?? HINT_META[1];
              return (
                <div key={hint.level}>
                  <span
                    className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${meta.tag}`}
                  >
                    {meta.title}
                  </span>
                  <p className="mt-2 text-sm leading-relaxed text-stone-800">
                    {hint.text}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-4">
            {hasMoreHints ? (
              <button
                type="button"
                onClick={() =>
                  setRevealedCount((c) => Math.min(sortedHints.length, c + 1))
                }
                className="rounded-md bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink-hover"
              >
                Bir ipucu daha ({revealedCount + 1}/{sortedHints.length})
              </button>
            ) : (
              <span className="text-xs font-medium text-coach">
                Tüm ipuçları açıldı. Şimdi kodunu kendin düzenlemeyi dene.
              </span>
            )}

            {revealedCount > 1 && (
              <button
                type="button"
                onClick={() => setRevealedCount(1)}
                className="text-xs font-medium text-stone-500 underline-offset-4 hover:text-stone-900 hover:underline"
              >
                İpuçlarını sıfırla
              </button>
            )}
          </div>
        </section>
      )}

      {/* Pratik Görevi */}
      {feedback.practiceTask && (
        <section className="rounded-md border border-stone-300 bg-surface p-5">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
            Pratik görevi
          </span>
          <h3 className="mt-1.5 font-serif text-lg font-semibold text-stone-900">
            {feedback.practiceTask.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
            {feedback.practiceTask.description}
          </p>

          {feedback.practiceTask.starterCode && (
            <div className="mt-3 overflow-hidden rounded-md border border-term-line bg-term">
              <div className="border-b border-term-line px-3.5 py-2 text-xs text-stone-400">
                başlangıç kodu
              </div>
              <pre className="overflow-x-auto px-3.5 py-3 font-mono text-xs leading-relaxed text-stone-200">
                {feedback.practiceTask.starterCode}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
