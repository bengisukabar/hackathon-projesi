"use client";

import { useState } from "react";
import type { ClassAnalysis } from "@/lib/types";
import { tagLabel } from "@/lib/labels";

interface ClassSummaryProps {
  analysis: ClassAnalysis | null;
  onReanalyze?: () => Promise<void>;
}

export function ClassSummary({ analysis, onReanalyze }: ClassSummaryProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReanalyze() {
    if (!onReanalyze) return;
    setError(null);
    setRefreshing(true);
    try {
      await onReanalyze();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analiz yenilenemedi.");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            Sınıf Özeti &amp; Hata Kümeleri
          </h2>
          <p className="text-xs text-slate-500">
            Analyzer Agent&apos;ın sınıf geneli puan ve hata dağılımı.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {analysis && (
            <div className="flex items-center gap-2 text-xs">
              <div className="rounded-xl bg-slate-100 px-3 py-1.5 text-center">
                <div className="text-xs font-semibold text-slate-500">
                  Teslim
                </div>
                <div className="font-bold text-slate-900">
                  {analysis.submissionCount}
                </div>
              </div>
              <div className="rounded-xl bg-indigo-50 px-3 py-1.5 text-center">
                <div className="text-xs font-semibold text-indigo-600">
                  Ortalama
                </div>
                <div className="font-bold text-indigo-900">
                  {analysis.averageScore}
                </div>
              </div>
            </div>
          )}

          {onReanalyze && (
            <button
              type="button"
              disabled={refreshing}
              onClick={handleReanalyze}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              {refreshing && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              )}
              {refreshing ? "Yenileniyor..." : "Analizi yenile"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
          {error}
        </div>
      )}

      {!analysis ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500 sm:text-sm">
          Henüz sınıf analizi oluşturulmadı.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200 sm:text-sm">
            {analysis.summary}
          </p>

          {analysis.clusters.length > 0 && (
            <div className="space-y-2">
              {analysis.clusters.map((cluster) => (
                <div
                  key={cluster.tag}
                  className="rounded-xl border border-slate-200 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200"
                        title={cluster.tag}
                      >
                        {tagLabel(cluster.tag)}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {cluster.label}
                      </span>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {cluster.count} öğrenci
                    </span>
                  </div>
                  {cluster.students.length > 0 && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      Öğrenciler: {cluster.students.join(", ")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
