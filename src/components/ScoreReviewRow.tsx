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
  queued: { label: "sırada", cls: "border border-stone-300 bg-paper text-stone-600" },
  grading: { label: "değerlendiriliyor", cls: "border border-ink/30 bg-ink/10 text-ink" },
  graded: { label: "puanlandı", cls: "border border-stone-300 bg-paper text-stone-700" },
  failed: { label: "başarısız", cls: "border border-rose-300 bg-rose-50 text-rose-700" },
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
      className={`rounded-md border bg-surface transition ${
        highlighted
          ? "border-rose-400 ring-1 ring-rose-400"
          : isFailed
            ? "border-rose-200"
            : "border-stone-300"
      }`}
    >
      {/* Üst Özet Satırı */}
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-serif text-base font-semibold text-stone-900">
              {submission.studentName}
            </h3>

            <span
              className={`rounded px-1.5 py-0.5 text-xs font-medium ${statusInfo.cls}`}
            >
              {statusInfo.label}
            </span>

            {!isFailed &&
              !isRunning &&
              (submission.approvalStatus === "approved" ? (
                <span className="rounded border border-coach/30 bg-coach/10 px-1.5 py-0.5 text-xs font-medium text-coach">
                  onaylı · {submission.finalScore}/100
                </span>
              ) : (
                <span className="rounded border border-analyzer/30 bg-analyzer/10 px-1.5 py-0.5 text-xs font-medium text-analyzer">
                  onay bekliyor
                </span>
              ))}
          </div>

          {isFailed && (
            <p className="mt-1.5 text-xs text-rose-700">
              {lastErrorSummary ? `Son hata: ${lastErrorSummary}` : "Değerlendirme tamamlanamadı. Hata detayını Canlı Agent İzleri panelinden görebilir veya yeniden deneyebilirsiniz."}
            </p>
          )}

          {isRunning && (
            <p className="mt-1.5 text-xs text-ink">
              Grader kodu sandbox&apos;ta test edip kriterlere göre puanlıyor…
            </p>
          )}

          {error && (
            <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-stone-600">
            {submission.testResult && (
              <span
                className={
                  submission.testResult.passed === submission.testResult.total
                    ? "text-coach"
                    : "text-stone-600"
                }
              >
                test {submission.testResult.passed}/{submission.testResult.total}
              </span>
            )}

            {submission.graderScore !== undefined && (
              <span className="text-grader">grader {submission.graderScore}/100</span>
            )}

            {submission.errorTags.map((tag) => (
              <span key={tag} className="font-sans text-stone-500" title={tag}>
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
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-paper px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
            >
              {retrying && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-600 border-t-transparent" />
              )}
              {retrying ? "Başlatılıyor…" : "Tekrar dene"}
            </button>
          )}
          <Link
            href={`/student?id=${submission.id}`}
            className="rounded-md border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
          >
            Öğrenci görünümü
          </Link>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              canApprove && !expanded
                ? "bg-ink text-white hover:bg-ink-hover"
                : "border border-stone-300 text-stone-700 hover:bg-stone-100"
            }`}
          >
            {expanded
              ? "Detayı gizle"
              : canApprove
                ? "İncele & onayla"
                : "Detayları gör"}
          </button>
        </div>
      </div>

      {/* Açılır Kriterler, Kanıtlar ve Onay Alanı */}
      {expanded && (
        <div className="space-y-4 border-t border-stone-200 bg-paper p-4">
          {isFailed && (
            <div className="rounded-md border border-rose-200 bg-rose-50 p-3.5 text-sm leading-relaxed text-rose-800">
              <div className="font-semibold text-rose-900">
                Değerlendirme hatası
              </div>
              <p className="mt-1 text-xs sm:text-sm">
                Grader bu teslimi işlerken bir hata ile karşılaştı. Adım adım hata kaydını yukarıdaki{" "}
                <strong>Canlı Agent İzleri</strong> panelinden inceleyebilir veya <strong>Tekrar dene</strong> butonuyla değerlendirmeyi yeniden başlatabilirsiniz.
              </p>
            </div>
          )}

          {submission.graderSummary && (
            <p className="border-l-2 border-grader/30 pl-3 text-sm leading-relaxed text-stone-700">
              <span className="font-semibold text-stone-900">Grader özeti. </span>
              {submission.graderSummary}
            </p>
          )}

          {submission.breakdown && submission.breakdown.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                Kriter bazlı puanlama &amp; kanıtlar
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {submission.breakdown.map((item) => (
                  <div
                    key={item.criterion}
                    className="rounded-md border border-stone-200 bg-surface p-3"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-stone-900">
                        {item.criterion}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-semibold text-ink">
                        {item.score}/{item.max}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                      {item.justification}
                    </p>
                    {item.evidence.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-stone-200 pt-2">
                        {item.evidence.map((ev, idx) => (
                          <li key={idx} className="text-xs text-stone-600">
                            {ev.file && (
                              <code className="mr-1 rounded bg-stone-100 px-1 py-0.5 font-mono text-ink">
                                {ev.file}
                                {ev.lineStart ? `:${ev.lineStart}` : ""}
                                {ev.lineEnd && ev.lineEnd !== ev.lineStart
                                  ? `-${ev.lineEnd}`
                                  : ""}
                              </code>
                            )}
                            {ev.test && (
                              <code className="mr-1 rounded bg-stone-100 px-1 py-0.5 font-mono text-analyzer">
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
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                  Öğrenci kodu
                </h4>
                <pre className="max-h-56 overflow-auto rounded-md border border-term-line bg-term p-3 font-mono text-xs leading-relaxed text-stone-200">
                  {submission.code}
                </pre>
              </div>
            )}

            {submission.testResult && (
              <div>
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">
                  Test çıktısı · {submission.testResult.passed}/
                  {submission.testResult.total}
                </h4>
                {submission.testResult.failed.length > 0 ? (
                  <ul className="space-y-1.5 rounded-md border border-rose-200 bg-rose-50/70 p-3 font-mono text-xs">
                    {submission.testResult.failed.map((f) => (
                      <li key={f.name}>
                        <span className="font-semibold text-rose-800">{f.name}:</span>{" "}
                        <span className="text-rose-900">{f.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-md border border-coach/30 bg-coach/10 p-3 text-xs font-medium text-coach">
                    Tüm gizli testler başarıyla geçti.
                  </div>
                )}
              </div>
            )}
          </div>

          {canApprove && (
            <div className="rounded-md border border-ink/25 bg-surface p-3.5">
              <div className="grid gap-3 sm:grid-cols-[110px_1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Final puan
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 font-mono text-sm font-semibold outline-none focus:border-ink focus:ring-2 focus:ring-ink/15"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Hoca notu{" "}
                    {isScoreModified ? (
                      <span className="text-rose-600">
                        (puan değiştiği için zorunlu)
                      </span>
                    ) : (
                      <span className="font-normal text-stone-400">
                        (isteğe bağlı)
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={teacherNote}
                    onChange={(e) => setTeacherNote(e.target.value)}
                    placeholder="Örn: Base case yaklaşımı doğru, küçük bir puan düzeltmesi yapıldı."
                    className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none focus:border-ink focus:ring-2 focus:ring-ink/15"
                  />
                </div>

                <button
                  type="button"
                  disabled={approving}
                  onClick={handleApprove}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-hover disabled:opacity-60"
                >
                  {approving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  )}
                  {submission.approvalStatus === "approved"
                    ? "Güncelle ve koçu yenile"
                    : "Onayla ve koçu tetikle"}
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
