"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiAuthError } from "@/lib/api";
import type { CoachFeedback, SessionUser, Submission } from "@/lib/types";
import { CoachPanel } from "@/components/CoachPanel";

function StudentPanelContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQueryIdRef = useRef<string | null>(searchParams.get("id"));

  const [user, setUser] = useState<SessionUser | null>(null);
  const [assignmentTitle, setAssignmentTitle] = useState<string>("");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [coach, setCoach] = useState<CoachFeedback | null>(null);

  const [listLoading, setListLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let redirecting = false;

    async function load() {
      try {
        const me = await api.me();
        if (!active) return;
        if (!me) {
          redirecting = true;
          router.replace("/login");
          return;
        }
        setUser(me);

        const initialQueryId = initialQueryIdRef.current;

        if (me.role === "student") {
          const [mine, assignments] = await Promise.all([
            api.mySubmissions(),
            api.listAssignments().catch(() => []),
          ]);
          if (!active) return;
          if (assignments[0]) {
            setAssignmentTitle(assignments[0].title);
          }
          setSubmissions(mine);
          setSelectedId(initialQueryId ?? mine[0]?.id ?? "");
        } else {
          // Hoca rolü: mevcut sınıf listesi ve seçici aynen kalsın
          const assignments = await api.listAssignments();
          if (!active || assignments.length === 0) return;
          const first = assignments[0];
          setAssignmentTitle(first.title);

          const all = await api.listSubmissions(first.id);
          if (!active) return;
          setSubmissions(all);

          if (all.length > 0) {
            const initialId =
              initialQueryId && all.some((s) => s.id === initialQueryId)
                ? initialQueryId
                : all[0].id;
            setSelectedId(initialId);
          } else {
            setSelectedId("");
          }
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiAuthError && err.status === 403) {
          setForbidden(true);
        } else if (err instanceof ApiAuthError && err.status === 401) {
          redirecting = true;
          router.replace("/login");
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Öğrenci listesi yüklenirken bir hata oluştu."
          );
        }
      } finally {
        if (active && !redirecting) setListLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [router]);

  const loadStudentDetail = useCallback(
    async (id: string, silent = false) => {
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
        if (err instanceof ApiAuthError && err.status === 403) {
          setForbidden(true);
        } else if (err instanceof ApiAuthError && err.status === 401) {
          router.replace("/login");
        } else if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : "Teslim bilgisi alınırken bir hata oluştu."
          );
        }
      } finally {
        if (!silent) setDetailLoading(false);
      }
    },
    [router]
  );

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

  if (forbidden) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="rounded-md border border-rose-300 bg-rose-50 p-6 font-semibold text-rose-900">
          Erişim yetkin yok
        </div>
      </div>
    );
  }

  if (listLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-stone-500">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink border-t-transparent" />
        <span>Öğrenci paneli yükleniyor…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md border border-rose-300 bg-rose-50 p-6 text-sm text-rose-900">
        <h2 className="font-serif text-base font-semibold">Bir hata oluştu</h2>
        <p className="mt-1 text-rose-800">{error}</p>
        {user?.role === "teacher" && (
          <Link
            href="/teacher"
            className="mt-4 inline-block rounded-md bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink-hover"
          >
            Hoca paneline dön
          </Link>
        )}
      </div>
    );
  }

  if (submissions.length === 0 && !selectedId) {
    return (
      <div className="rounded-md border border-dashed border-stone-300 bg-surface p-10 text-center">
        <h2 className="font-serif text-xl font-semibold text-stone-900">
          Henüz görüntülenecek teslim yok
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-600">
          {user?.role === "student"
            ? "Henüz sana ait değerlendirilmiş bir teslim bulunmuyor."
            : "Hoca Paneli üzerinden yeni bir öğrenci teslimi gönderildiğinde burada öğrenci bazlı durum ve koçluk geri bildirimleri görünecek."}
        </p>
        {user?.role === "teacher" && (
          <Link
            href="/teacher"
            className="mt-5 inline-block rounded-md bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink-hover"
          >
            Hoca paneline git
          </Link>
        )}
      </div>
    );
  }

  const isApproved = submission?.approvalStatus === "approved";
  const isFailed = submission?.status === "failed";
  const isGrading =
    submission?.status === "queued" || submission?.status === "grading";

  return (
    <div className="space-y-8">
      {/* Üst Öğrenci Seçici Bar */}
      <section className="border-b border-stone-300 pb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink">
              Öğrenci paneli
            </span>
            <h1 className="mt-1.5 font-serif text-2xl font-semibold leading-tight text-stone-900 sm:text-3xl">
              {assignmentTitle || "Ödev geri bildirimi"}
            </h1>
          </div>

          {(user?.role !== "student" || submissions.length > 1) && (
            <div className="flex flex-wrap gap-1.5">
              {submissions.map((s) => {
                const active = s.id === selectedId;
                const dotColor =
                  s.status === "failed"
                    ? "bg-rose-500"
                    : s.approvalStatus === "approved"
                      ? "bg-coach"
                      : "bg-analyzer";
                const dotTitle =
                  s.status === "failed"
                    ? "Değerlendirme hatası"
                    : s.approvalStatus === "approved"
                      ? "Onaylandı"
                      : "Onay bekliyor";

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectStudent(s.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                      active
                        ? "border-ink bg-ink text-white"
                        : "border-stone-300 bg-paper text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    <span>{s.studentName}</span>
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${dotColor}`}
                      title={dotTitle}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {detailLoading || !submission ? (
        <div className="rounded-md border border-stone-300 bg-surface p-10 text-center text-sm text-stone-500">
          Öğrenci bilgileri yükleniyor…
        </div>
      ) : isFailed ? (
        /* DURUM 0: DEĞERLENDİRME HATASI */
        <section className="rounded-md border border-rose-200 bg-rose-50/60 p-6 sm:p-8">
          <span className="rounded border border-rose-300 bg-rose-100/60 px-2 py-0.5 text-xs font-medium text-rose-800">
            değerlendirme tamamlanamadı
          </span>
          <h2 className="mt-3 font-serif text-2xl font-semibold text-stone-900">
            {submission.studentName} — sistem hatası
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-700">
            Değerlendirme sırasında bir sorun oluştu, hocan tekrar deneyecek.
          </p>
        </section>
      ) : isGrading ? (
        /* DURUM 0.5: HALA DEĞERLENDİRİLİYOR */
        <section className="rounded-md border border-ink/25 bg-surface p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink border-t-transparent" />
            <span className="text-xs font-semibold uppercase tracking-wide text-ink">
              değerlendiriliyor
            </span>
          </div>
          <h2 className="mt-3 font-serif text-2xl font-semibold text-stone-900">
            Merhaba {submission.studentName}, kodun test ediliyor
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-700">
            Kodun izole sandbox ortamında çalıştırılıyor. Testler bittiğinde sayfa otomatik olarak güncellenecek.
          </p>
        </section>
      ) : !isApproved ? (
        /* DURUM 1: ONAY BEKLENİYOR */
        <div className="space-y-5">
          <section className="rounded-md border border-stone-300 bg-surface p-6 sm:p-8">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="rounded border border-analyzer/30 bg-analyzer/10 px-2 py-0.5 text-xs font-medium text-analyzer">
                  hocanın onayı bekleniyor
                </span>
                <h2 className="mt-3 font-serif text-2xl font-semibold text-stone-900">
                  Merhaba {submission.studentName}, teslimin inceleniyor
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-700">
                  Otomatik testlerin tamamlandı. Hocan değerlendirmeyi onayladıktan sonra final puanın ve kişisel Coach ipuçların burada açılacak.
                </p>
              </div>

              {submission.testResult && (
                <div className="shrink-0 border-l border-stone-300 pl-5 text-center">
                  <div className="text-xs uppercase tracking-wide text-stone-500">
                    Test
                  </div>
                  <div className="mt-0.5 font-serif text-3xl font-semibold text-stone-900">
                    {submission.testResult.passed}
                    <span className="text-stone-400">/{submission.testResult.total}</span>
                  </div>
                  <div className="text-xs text-stone-500">geçti</div>
                </div>
              )}
            </div>
          </section>

          {submission.testResult && <TestSummaryCard submission={submission} />}
        </div>
      ) : (
        /* DURUM 2: ONAYLI + COACH PANEL */
        <div className="space-y-6">
          <section className="rounded-md border border-stone-300 bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-coach/30 bg-coach/10 px-2 py-0.5 text-xs font-medium text-coach">
                    hoca onaylı
                  </span>
                  {submission.testResult && (
                    <span className="font-mono text-xs text-stone-500">
                      test {submission.testResult.passed}/{submission.testResult.total}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 font-serif text-3xl font-semibold text-stone-900">
                  {submission.studentName}
                </h2>
                {submission.teacherNote && (
                  <p className="mt-3 border-l-2 border-ink/30 pl-3 text-sm leading-relaxed text-stone-700">
                    <span className="font-semibold text-stone-900">Hoca notu. </span>
                    {submission.teacherNote}
                  </p>
                )}
              </div>

              <div className="shrink-0 border-l border-stone-300 pl-5 text-center sm:pl-6">
                <div className="text-xs uppercase tracking-wide text-stone-500">
                  Onaylı puan
                </div>
                <div className="font-serif text-5xl font-semibold leading-none text-stone-900">
                  {submission.finalScore ?? submission.graderScore ?? "–"}
                  <span className="align-top text-xl text-stone-400">/100</span>
                </div>
              </div>
            </div>
          </section>

          {submission.testResult && <TestSummaryCard submission={submission} />}

          {coach ? (
            <CoachPanel key={coach.submissionId} feedback={coach} />
          ) : (
            <section className="rounded-md border border-stone-300 bg-surface p-6 text-center">
              <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-coach border-t-transparent" />
              <h3 className="font-serif text-base font-semibold text-stone-900">
                Coach kişisel geri bildirimini hazırlıyor…
              </h3>
              <p className="mt-1 text-xs text-stone-500">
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
    <section className="rounded-md border border-stone-300 bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-lg font-semibold text-stone-900">
          Test sonuçları
        </h3>
        <span
          className={`font-mono text-xs ${allPassed ? "text-coach" : "text-analyzer"}`}
        >
          {tr.passed} geçti · {tr.total - tr.passed} kaldı
        </span>
      </div>

      {tr.failed.length > 0 ? (
        <ul className="mt-3 divide-y divide-stone-200 border-t border-stone-200">
          {tr.failed.map((f) => (
            <li key={f.name} className="py-2.5 font-mono text-xs">
              <span className="font-semibold text-rose-800">{f.name}</span>
              <p className="mt-1 text-rose-900">{f.message}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 rounded-md border border-coach/30 bg-coach/10 px-3.5 py-2.5 text-sm font-medium text-coach">
          Tüm gizli testler ({tr.passed}/{tr.total}) başarıyla geçti.
        </div>
      )}
    </section>
  );
}

export default function StudentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-stone-500">
          Öğrenci paneli yükleniyor…
        </div>
      }
    >
      <StudentPanelContent />
    </Suspense>
  );
}
