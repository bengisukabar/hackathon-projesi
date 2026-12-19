"use client";

import type { ClassAnalysis } from "@/lib/types";

interface ClassSummaryProps {
  analysis: ClassAnalysis | null;
}

export function ClassSummary({ analysis }: ClassSummaryProps) {
  if (!analysis) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 sm:text-base">
          Sınıf Özeti &amp; Hata Kümeleri
        </h2>
        <p className="mt-2 text-xs text-slate-500">
          Henüz sınıf analizi oluşmadı. İlk teslim değerlendirildiğinde Analyzer Agent burayı doldurur.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            Sınıf Özeti &amp; Hata Kümeleri
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {analysis.summary}
          </p>
        </div>

        <div className="flex gap-2">
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-center ring-1 ring-slate-200">
            <div className="text-[11px] font-medium text-slate-500">Teslim</div>
            <div className="text-lg font-bold text-slate-900">
              {analysis.submissionCount}
            </div>
          </div>
          <div className="rounded-xl bg-indigo-50 px-3 py-2 text-center ring-1 ring-indigo-200">
            <div className="text-[11px] font-medium text-indigo-700">Ortalama</div>
            <div className="text-lg font-bold text-indigo-700">
              {Math.round(analysis.averageScore)}
            </div>
          </div>
        </div>
      </div>

      {analysis.clusters.length > 0 && (
        <div className="mt-4 space-y-3">
          {analysis.clusters.map((cluster) => {
            const pct = Math.round(cluster.ratio * 100);
            return (
              <div
                key={cluster.tag}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 sm:text-sm">
                      {cluster.label}
                    </span>
                    <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                      {cluster.tag}
                    </code>
                  </div>
                  <span className="text-xs font-semibold text-indigo-700">
                    {cluster.count} öğrenci (%{pct})
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all"
                    style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-600">{cluster.description}</p>
                {cluster.students.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {cluster.students.map((name) => (
                      <span
                        key={name}
                        className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
