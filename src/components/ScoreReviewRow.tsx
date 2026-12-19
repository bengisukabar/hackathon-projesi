"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ApproveBody, Submission } from "@/lib/types";
import { tagLabel } from "@/lib/labels";

interface ScoreReviewRowProps {
  submission: Submission;
  highlighted?: boolean;
  onApprove: (id: string, body: ApproveBody) => Promise<void>;
  onRetry?: (id: string) => Promise<void>;
  lastErrorSummary?: string;
}

const STATUS_BADGE: Record<Submission["status"], { label: string; cls: string }> = {
  queued: { label: "Sırada", cls: "bg-slate-100 text-slate-600" },
  grading: { label: "Değerlendiriliyor", cls: "bg-indigo-100 text-indigo-700" },
  graded: { label: "Puanlandı", cls: "bg-indigo-50 text-indigo-700" },
  failed: { label: "Başarısız", cls: "bg-rose-100 text-rose-700" },
};

export function ScoreReviewRow({
  submission,
  highlighted = false,
  onApprove,
  onRetry,
  lastErrorSummary,
}: ScoreReviewRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [scoreInput, setScoreInput] = useState<string>(
    String(submission.finalScore ?? submission.graderScore ?? "")
  );
  const [teacherNote, setTeacherNote] = useState(submission.teacherNote ?? "");
  const [approving, setApproving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setScoreInput(String(submission.finalScore ?? submission.graderScore ?? ""));
    setTeacherNote(submission.teacherNote ?? "");
  }, [submission.finalScore, submission.graderScore, submission.teacherNote]);

  const numericScore = Number(scoreInput);
  const isScoreModified =
    submission.graderScore !== undefined &&
    !Number.isNaN(numericScore) &&
    numericScore !== submission.graderScore;

  const canApprove = submission.status === "graded";
  const isFailed = submission.status === "failed";
  const isRunning = submission.status === "queued" || submission.status === "grading";
  const statusInfo = STATUS_BADGE[submission.status];

  async function handleApprove() {
    setError(null);
    if (
      scoreInput.trim() === "" ||
      Number.isNaN(numericScore) ||
      numericScore < 0 ||
      numericScore > 100
    ) {
      setError("0 ile 100 arasında geçerli bir puan girin.");
      return;
    }
    if (isScoreModified && !teacherNote.trim()) {
      setError("AI puanını değiştirdiğiniz için kısa bir hoca notu zorunludur.");
      return;
    }

    setApproving(true);
    try {
      await onApprove(submission.id, {
        finalScore: numericScore,
        teacherNote: teacherNote.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onaylama başarısız oldu.");
    } finally {
      setApproving(false);
    }
  }

  async function handleRetry() {
    if (!onRetry) return;
    setError(null);
    setRetrying(true);
    try {
      await onRetry(submission.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Yeniden deneme başlatılamadı.");
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border bg-white transition ${
        highlighted
          ? "border-rose-400 ring-2 ring-rose-300 shadow-md"
          : isFailed
            ? "border-rose-200 shadow-sm"
            : "border-slate-200 shadow-sm"
      }`}
    >
      {/* Üst Özet Satırı */}
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900 sm:text-base">
              {submission.studentName}
            </h3>

            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusInfo.cls}`}
            >
              {isRunning && "⏳ "}
              {isFailed && "⚠️ "}
              {statusInfo.label}
            </span>

            {!isFailed &&
              !isRunning &&
              (submission.approvalStatus === "approved" ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  ✓ Onaylandı ({submission.finalScore}/100)
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Onay Bekliyor
                </span>
              ))}
          </div>

          {isFailed && (
            <p className="mt-1.5 text-xs text-rose-700">
              {lastErrorSummary ? `Son hata: ${lastErrorSummary}` : "Değerlendirme tamamlanamadı. Hata detayını Canlı Agent İzleri panelinden görebilir veya yeniden deneyebilirsiniz."}
            </p>
          )}

          {isRunning && (
            <p className="mt-1.5 text-xs text-indigo-700">
              Grader Agent kodu sandbox&apos;ta test edip kriterlere göre puanlıyor...
            </p>
          )}

          {error && (
            <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {submission.testResult && (
              <span
                className={`rounded-lg px-2 py-0.5 font-semibold ${
                  submission.testResult.passed === submission.testResult.total
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                    : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                Test: {submission.testResult.passed}/{submission.testResult.total}
              </span>
            )}

            {submission.graderScore !== undefined && (
              <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 ring-1 ring-indigo-200">
                Grader: {submission.graderScore}/100
              </span>
            )}

            {submission.errorTags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
                title={tag}
              >
                {tagLabel(tag)}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFailed && onRetry && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
            >
              {retrying && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              )}
              {retrying ? "Başlatılıyor..." : "Tekrar dene"}
            </button>
          )}
          <Link
            href={`/student?id=${submission.id}`}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Öğrenci Görünümü
          </Link>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {expanded
              ? "Detayı Gizle"
              : canApprove
                ? "İncele & Onayla"
                : "Detayları Gör"}
          </button>
        </div>
      </div>

      {/* Açılır Kriterler, Kanıtlar ve Onay Alanı */}
      {expanded && (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/70 p-4">
          {isFailed && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-800 sm:text-sm">
              <div className="font-bold text-rose-900">
                Değerlendirme Hatası (status: failed)
              </div>
              <p className="mt-1">
                Grader Agent bu teslimi işlerken bir hata ile karşılaştı. Adım adım hata kaydını yukarıdaki{" "}
                <strong>Canlı Agent İzleri</strong> panelinden inceleyebilir veya <strong>Tekrar dene</strong> butonuyla pipeline&apos;ı yeniden tetikleyebilirsiniz.
              </p>
            </div>
          )}

          {submission.graderSummary && (
            <p className="rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200 sm:text-sm">
              <span className="font-bold text-slate-900">Grader Özeti: </span>
              {submission.graderSummary}
            </p>
          )}

          {submission.breakdown && submission.breakdown.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Kriter Bazlı Puanlama &amp; Kanıtlar
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {submission.breakdown.map((item) => (
                  <div
                    key={item.criterion}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 sm:text-sm">
                        {item.criterion}
                      </span>
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                        {item.score} / {item.max}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">
                      {item.justification}
                    </p>
                    {item.evidence.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                        {item.evidence.map((ev, idx) => (
                          <li key={idx} className="text-xs text-slate-600">
                            {ev.file && (
                              <code className="mr-1 rounded bg-slate-100 px-1 py-0.5 font-mono text-indigo-700">
                                {ev.file}
                                {ev.lineStart ? `:${ev.lineStart}` : ""}
                                {ev.lineEnd && ev.lineEnd !== ev.lineStart
                                  ? `-${ev.lineEnd}`
                                  : ""}
                              </code>
                            )}
                            {ev.test && (
                              <code className="mr-1 rounded bg-amber-50 px-1 py-0.5 font-mono text-amber-800">
                                {ev.test}
                              </code>
                            )}
                            <span>{ev.note}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 lg:grid-cols-2">
            {submission.code && (
              <div>
                <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Öğrenci Kodu
                </h4>
                <pre className="max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-slate-100">
                  {submission.code}
                </pre>
              </div>
            )}

            {submission.testResult && (
              <div>
                <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                  Test Çıktısı ({submission.testResult.passed}/
                  {submission.testResult.total})
                </h4>
                {submission.testResult.failed.length > 0 ? (
                  <ul className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs">
                    {submission.testResult.failed.map((f) => (
                      <li key={f.name}>
                        <code className="font-mono font-bold text-rose-800">
                          {f.name}:
                        </code>{" "}
                        <span className="text-rose-900">{f.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    Tüm gizli testler başarıyla geçti.
                  </div>
                )}
              </div>
            )}
          </div>

          {canApprove && (
            <div className="rounded-xl border border-indigo-200 bg-white p-3.5">
              <div className="grid gap-3 sm:grid-cols-[120px_1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Final Puan
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Hoca Notu{" "}
                    {isScoreModified ? (
                      <span className="text-rose-600">
                        (Puan değiştiği için zorunlu)
                      </span>
                    ) : (
                      <span className="font-normal text-slate-400">
                        (İsteğe bağlı)
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={teacherNote}
                    onChange={(e) => setTeacherNote(e.target.value)}
                    placeholder="Örn: Base case yaklaşımı doğru, küçük bir puan düzeltmesi yapıldı."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <button
                  type="button"
                  disabled={approving}
                  onClick={handleApprove}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {approving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  {submission.approvalStatus === "approved"
                    ? "Güncelle ve Koçu Yenile"
                    : "Onayla ve Koçu Tetikle"}
                </button>
              </div>

              {error && (
                <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
