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
    <section className="rounded-md border border-stone-300 bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <span className="rounded border border-analyzer/30 bg-analyzer/10 px-2 py-0.5 text-xs font-semibold text-analyzer">
          Analyzer önerisi
        </span>
        <span className="text-xs text-stone-500">Sonraki dersin ilk 10 dakikası</span>
      </div>

      <h3 className="mt-2.5 font-serif text-lg font-semibold text-stone-900">
        {nextLesson.title}
      </h3>

      {nextLesson.concepts.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {nextLesson.concepts.map((concept) => (
            <span
              key={concept}
              className="rounded border border-stone-300 bg-paper px-2 py-0.5 text-xs font-medium text-stone-700"
            >
              {concept}
            </span>
          ))}
        </div>
      )}

      <ol className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
        {nextLesson.steps.map((step, idx) => (
          <li
            key={`${step.minute}-${idx}`}
            className="flex items-start gap-3 py-2.5 text-sm"
          >
            <span className="shrink-0 font-mono text-xs font-semibold text-analyzer">
              {String(step.minute).padStart(2, "0")} dk
            </span>
            <span className="text-stone-700">{step.action}</span>
          </li>
        ))}
      </ol>

      {nextLesson.boardExample && (
        <div className="mt-4 overflow-hidden rounded-md border border-term-line bg-term text-stone-100">
          <div className="border-b border-term-line px-3.5 py-2 text-xs font-medium text-stone-300">
            Tahta örneği · {nextLesson.boardExample.title}
          </div>
          <pre className="overflow-x-auto px-3.5 py-3 font-mono text-xs leading-relaxed text-stone-200">
            {nextLesson.boardExample.code}
          </pre>
          <div className="border-t border-term-line px-3.5 py-2.5 text-xs text-stone-300">
            <span className="font-semibold text-[#DBA85A]">Sınıfa sor: </span>
            {nextLesson.boardExample.question}
          </div>
        </div>
      )}
    </section>
  );
}
