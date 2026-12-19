"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import type { CoachFeedback, Submission } from "@/lib/types";
import { CoachPanel } from "@/components/CoachPanel";

function StudentPanelContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryId = searchParams.get("id");

  const [assignmentTitle, setAssignmentTitle] = useState<string>("");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(queryId);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [coach, setCoach] = useState<CoachFeedback | null>(null);

  const [listLoading, setListLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadList() {
      try {
        const assignments = await api.listAssignments();
        if (!active || assignments.length === 0) return;
        const first = assignments[0];
        setAssignmentTitle(first.title);

        const subs = await api.listSubmissions(first.id);
        if (!active) return;
        setSubmissions(subs);

        if (subs.length > 0) {
          const initialId =
            queryId && subs.some((s) => s.id === queryId)
              ? queryId
              : subs[0].id;
          setSelectedId(initialId);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Öğrenci listesi yüklenirken bir hata oluştu."
          );
        }
      } finally {
        if (active) setListLoading(false);
      }
    }
    loadList();
    return () => {
      active = false;
    };
  }, [queryId]);

  const loadStudentDetail = useCallback(async (id: string, silent = false) => {
    if (!silent) setDetailLoading(true);
    try {
      const sub = await api.getSubmission(id);
      setSubmission(sub);

      if (sub.approvalStatus === "approved") {
        const feedback = await api.getCoach(id);
        setCoach(feedback);
      } else {
        setCoach(null);
      }
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error
            ? err.message
            : "Teslim bilgisi alınırken bir hata oluştu."
        );
      }
    } finally {
      if (!silent) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    loadStudentDetail(selectedId);
  }, [selectedId, loadStudentDetail]);

  useEffect(() => {
    if (!selectedId || !submission) return;
    const waitingCoach =
      submission.approvalStatus === "approved" && coach === null;
    const stillGrading =
      submission.status === "queued" || submission.status === "grading";

    if (!waitingCoach && !stillGrading) return;

    const timer = setInterval(() => {
      loadStudentDetail(selectedId, true);
    }, 3000);
    return () => clearInterval(timer);
  }, [selectedId, submission, coach, loadStudentDetail]);

  function handleSelectStudent(id: string) {
    setSelectedId(id);
    setCoach(null);
    router.replace(`/student?id=${id}`, { scroll: false });
  }

  if (listLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-slate-500">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        <span>Öğrenci paneli yükleniyor...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        <h2 className="font-bold">Bir hata oluştu</h2>
        <p className="mt-1 text-rose-800">{error}</p>
        <Link
          href="/teacher"
          className="mt-4 inline-block rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Hoca Paneline Dön
        </Link>
      </div>
    );
  }

  if (submissions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <h2 className="text-base font-bold text-slate-900">
          Henüz görüntülenecek teslim bulunmuyor
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
          Hoca Paneli üzerinden yeni bir öğrenci teslimi gönderildiğinde burada öğrenci bazlı durum ve koçluk geri bildirimleri görünecek.
        </p>
        <Link
          href="/teacher"
          className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Hoca Paneline Git
        </Link>
      </div>
    );
  }

  const isApproved = submission?.approvalStatus === "approved";
  const isFailed = submission?.status === "failed";
  const isGrading =
    submission?.status === "queued" || submission?.status === "grading";

  return (
    <div className="space-y-6">
      {/* Üst Öğrenci Seçici Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Öğrenci Paneli
            </span>
            <h1 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              {assignmentTitle || "Ödev Geri Bildirimi"}
            </h1>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {submissions.map((s) => {
              const active = s.id === selectedId;
              const dotColor =
                s.status === "failed"
                  ? "bg-rose-400"
                  : s.approvalStatus === "approved"
                    ? "bg-emerald-400"
                    : "bg-amber-400";
              const dotTitle =
                s.status === "failed"
                  ? "Değerlendirme Hatası"
                  : s.approvalStatus === "approved"
                    ? "Onaylandı"
                    : "Onay Bekliyor";

              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectStudent(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <span>{s.studentName}</span>
                  <span
                    className={`h-2 w-2 rounded-full ${dotColor}`}
                    title={dotTitle}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {detailLoading || !submission ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Öğrenci bilgileri yükleniyor...
        </div>
      ) : isFailed ? (
        /* DURUM 0: DEĞERLENDİRME HATASI */
        <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 shadow-sm sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
            ⚠️ Değerlendirme tamamlanamadı
          </span>
          <h2 className="mt-3 text-xl font-bold text-slate-900">
            {submission.studentName} — Sistem Hatası
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-700 sm:text-sm">
            Bu teslim otomatik olarak değerlendirilirken geçici bir teknik sorun oluştu. Hocan Hoca Paneli&apos;ndeki agent izlerinden hatayı inceleyip değerlendirmeyi yeniden başlatabilir.
          </p>
        </section>
      ) : isGrading ? (
        /* DURUM 0.5: HALA DEĞERLENDİRİLİYOR */
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
            <span className="text-xs font-bold text-indigo-900">
              Grader Agent çalışıyor...
            </span>
          </div>
          <h2 className="mt-3 text-xl font-bold text-slate-900">
            Merhaba {submission.studentName}, kodun test ediliyor
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-700 sm:text-sm">
            Kodun izole sandbox ortamında çalıştırılıyor. Testler bittiğinde sayfa otomatik olarak güncellenecek.
          </p>
        </section>
      ) : !isApproved ? (
        /* DURUM 1: ONAY BEKLENİYOR */
        <div className="space-y-5">
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm sm:p-8">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                  ⏳ Hocanın onayı bekleniyor
                </span>
                <h2 className="mt-3 text-xl font-bold text-slate-900">
                  Merhaba {submission.studentName}, teslimin inceleniyor
                </h2>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-700 sm:text-sm">
                  Otomatik testlerin tamamlandı. Hocan değerlendirmeyi onayladıktan sonra final puanın ve kişisel Coach Agent ipuçların burada açılacak.
                </p>
              </div>

              {submission.testResult && (
                <div className="shrink-0 rounded-2xl border border-amber-200 bg-white px-5 py-3 text-center shadow-sm">
                  <div className="text-xs font-semibold text-slate-500">
                    Test Özeti
                  </div>
                  <div className="mt-0.5 text-2xl font-extrabold text-slate-900">
                    {submission.testResult.passed} / {submission.testResult.total}
                  </div>
                  <div className="text-[11px] text-slate-500">test geçti</div>
                </div>
              )}
            </div>
          </section>

          {submission.testResult && <TestSummaryCard submission={submission} />}
        </div>
      ) : (
        /* DURUM 2: ONAYLI + COACH PANEL */
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    ✓ Hoca Onaylı
                  </span>
                  {submission.testResult && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      Test: {submission.testResult.passed}/{submission.testResult.total}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  {submission.studentName}
                </h2>
                {submission.teacherNote && (
                  <p className="mt-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-700 ring-1 ring-slate-200 sm:text-sm">
                    <span className="font-bold text-slate-900">Hoca Notu: </span>
                    {submission.teacherNote}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-emerald-600 px-6 py-4 text-center text-white shadow-sm">
                  <div className="text-xs font-medium text-emerald-100">
                    Onaylı Puan
                  </div>
                  <div className="text-4xl font-extrabold leading-none">
                    {submission.finalScore ?? submission.graderScore ?? "-"}
                    <span className="text-lg font-semibold text-emerald-200">
                      /100
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {submission.testResult && <TestSummaryCard submission={submission} />}

          {coach ? (
            <CoachPanel key={coach.submissionId} feedback={coach} />
          ) : (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 text-center shadow-sm">
              <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
              <h3 className="text-sm font-bold text-emerald-950">
                Coach Agent kişisel geri bildirimini hazırlıyor...
              </h3>
              <p className="mt-1 text-xs text-emerald-800">
                Sayfa birkaç saniye içinde otomatik güncellenecek.
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function TestSummaryCard({ submission }: { submission: Submission }) {
  const tr = submission.testResult;
  if (!tr) return null;

  const allPassed = tr.passed === tr.total;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 sm:text-base">
          Test Sonuçları
        </h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
            allPassed
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {tr.passed} geçti • {tr.total - tr.passed} kaldı
        </span>
      </div>

      {tr.failed.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {tr.failed.map((f) => (
            <li
              key={f.name}
              className="rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2.5 text-xs sm:text-sm"
            >
              <code className="font-mono font-bold text-rose-800">
                ✕ {f.name}
              </code>
              <p className="mt-1 font-mono text-xs text-rose-900">{f.message}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-800 sm:text-sm">
          ✓ Tüm gizli testler ({tr.passed}/{tr.total}) başarıyla geçti!
        </div>
      )}
    </section>
  );
}

export default function StudentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
          Öğrenci paneli yükleniyor...
        </div>
      }
    >
      <StudentPanelContent />
    </Suspense>
  );
}
