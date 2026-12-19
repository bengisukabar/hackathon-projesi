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
    <section className="rounded-md border border-stone-300 bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-stone-900">
            Sınıf özeti &amp; hata kümeleri
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Analyzer&apos;ın sınıf geneli puan ve hata dağılımı.
          </p>
        </div>

        <div className="flex items-center gap-4">
          {analysis && (
            <div className="flex items-center gap-4 text-right">
              <div>
                <div className="text-[11px] uppercase tracking-wide text-stone-500">
                  Teslim
                </div>
                <div className="font-serif text-lg font-semibold text-stone-900">
                  {analysis.submissionCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wide text-stone-500">
                  Ortalama
                </div>
                <div className="font-serif text-lg font-semibold text-ink">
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
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-60"
            >
              {refreshing && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink border-t-transparent" />
              )}
              {refreshing ? "Yenileniyor…" : "Analizi yenile"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {!analysis ? (
        <p className="mt-4 rounded-md border border-dashed border-stone-300 bg-paper px-4 py-6 text-center text-sm text-stone-500">
          Henüz sınıf analizi oluşturulmadı.
        </p>
      ) : (
        <div className="mt-4">
          <p className="border-l-2 border-ink/30 pl-3 text-sm leading-relaxed text-stone-700">
            {analysis.summary}
          </p>

          {analysis.clusters.length > 0 && (
            <div className="mt-4 divide-y divide-stone-200 border-t border-stone-200">
              {analysis.clusters.map((cluster) => (
                <div key={cluster.tag} className="py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-medium text-stone-900"
                        title={cluster.tag}
                      >
                        {tagLabel(cluster.tag)}
                      </span>
                      <span className="text-xs text-stone-500">{cluster.label}</span>
                    </div>
                    <span className="font-mono text-xs text-stone-500">
                      {cluster.count} öğrenci
                    </span>
                  </div>
                  {cluster.students.length > 0 && (
                    <p className="mt-1 text-xs text-stone-500">
                      {cluster.students.join(", ")}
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
