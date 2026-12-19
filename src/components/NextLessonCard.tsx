"use client";

import type { NextLessonCard as NextLessonCardData } from "@/lib/types";

interface NextLessonCardProps {
  nextLesson: NextLessonCardData | null;
}

export function NextLessonCard({ nextLesson }: NextLessonCardProps) {
  if (!nextLesson) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/90 via-white to-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-900">
            Sonraki Dersin İlk 10 Dakikası
          </span>
          <span className="text-xs text-amber-800/80">Analyzer Agent Önerisi</span>
        </div>
      </div>

      <h3 className="mt-2.5 text-base font-bold text-slate-900">
        {nextLesson.title}
      </h3>

      {nextLesson.concepts.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {nextLesson.concepts.map((concept) => (
            <span
              key={concept}
              className="rounded-full bg-amber-100/80 px-2.5 py-0.5 text-xs font-semibold text-amber-900"
            >
              {concept}
            </span>
          ))}
        </div>
      )}

      <ol className="mt-4 space-y-2">
        {nextLesson.steps.map((step, idx) => (
          <li
            key={`${step.minute}-${idx}`}
            className="flex items-start gap-3 rounded-xl border border-amber-100 bg-white px-3 py-2 text-xs sm:text-sm"
          >
            <span className="shrink-0 rounded-md bg-amber-500 px-2 py-0.5 font-mono text-xs font-bold text-white">
              {step.minute} dk
            </span>
            <span className="text-slate-700">{step.action}</span>
          </li>
        ))}
      </ol>

      {nextLesson.boardExample && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-900 p-3.5 text-slate-100">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
            <span>Tahta Örneği: {nextLesson.boardExample.title}</span>
          </div>
          <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-slate-100">
            {nextLesson.boardExample.code}
          </pre>
          <div className="mt-3 rounded-lg bg-slate-800 px-3 py-2 text-xs text-amber-100">
            <span className="font-bold text-amber-300">Sınıfa Sor: </span>
            {nextLesson.boardExample.question}
          </div>
        </div>
      )}
    </section>
  );
}
