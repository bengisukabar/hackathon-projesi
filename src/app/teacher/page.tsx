"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type {
  ApproveBody,
  Assignment,
  ClassAnalysis,
  ConsistencyFlag,
  CreateSubmissionBody,
  Submission,
  TraceEvent,
} from "@/lib/types";
import { HowItWorksCard } from "@/components/HowItWorksCard";
import { TracePanel } from "@/components/TracePanel";
import { NewSubmissionForm } from "@/components/NewSubmissionForm";
import { ClassSummary } from "@/components/ClassSummary";
import { NextLessonCard } from "@/components/NextLessonCard";
import { FlagsPanel } from "@/components/FlagsPanel";
import { ScoreReviewRow } from "@/components/ScoreReviewRow";

type ApprovalFilter = "all" | "pending" | "approved";

export default function TeacherPage() {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [analysis, setAnalysis] = useState<ClassAnalysis | null>(null);
  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [isStreamLive, setIsStreamLive] = useState(false);
  const [activeFlag, setActiveFlag] = useState<ConsistencyFlag | null>(null);
  const [filter, setFilter] = useState<ApprovalFilter>("all");
  const [showHowItWorks, setShowHowItWorks] = useState(true);
  const [showRubric, setShowRubric] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const streamCleanupRef = useRef<(() => void) | null>(null);

  const refreshData = useCallback(async (assignmentId: string) => {
    const [subs, clsAnalysis] = await Promise.all([
      api.listSubmissions(assignmentId),
      api.getAnalysis(assignmentId).catch(() => null),
    ]);
    setSubmissions(subs);
    setAnalysis(clsAnalysis);
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAssignments();
      if (list.length === 0) {
        setAssignment(null);
        return;
      }
      const first = list[0];
      setAssignment(first);
      await refreshData(first.id);

      const existingTraces = await api.listTraces({}).catch(() => []);
      if (existingTraces.length > 0) {
        setTraces(existingTraces);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Sunucuya bağlanılamadı. Lütfen bağlantıyı kontrol edip tekrar deneyin."
      );
    } finally {
      setLoading(false);
    }
  }, [refreshData]);

  useEffect(() => {
    loadInitial();
    return () => {
      streamCleanupRef.current?.();
    };
  }, [loadInitial]);

  // Kuyrukta veya değerlendirilen teslim varken 3 sn'de bir durumu tazele (failed/graded geçişleri için)
  useEffect(() => {
    if (!assignment) return;
    const hasActive = submissions.some(
      (s) => s.status === "queued" || s.status === "grading"
    );
    if (!hasActive) return;

    const timer = setInterval(() => {
      refreshData(assignment.id).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [assignment, submissions, refreshData]);

  function startTraceStream(params: { submissionId?: string; assignmentId?: string }) {
    streamCleanupRef.current?.();
    setIsStreamLive(true);
    streamCleanupRef.current = api.streamTraces(
      params,
      (event) => {
        setTraces((prev) => {
          if (prev.some((x) => x.id === event.id && x.createdAt === event.createdAt)) {
            return prev;
          }
          return [...prev, event];
        });
      },
      () => {
        setIsStreamLive(false);
        if (assignment) {
          refreshData(assignment.id).catch(() => {});
        }
      }
    );
  }

  async function handleNewSubmission(body: CreateSubmissionBody) {
    const { submission } = await api.createSubmission(body);
    setSubmissions((prev) => [submission, ...prev]);
    startTraceStream({ submissionId: submission.id, assignmentId: body.assignmentId });
  }

  async function handleRetry(id: string) {
    const { submission } = await api.retrySubmission(id);
    setSubmissions((prev) => prev.map((s) => (s.id === id ? submission : s)));
    startTraceStream({ submissionId: id, assignmentId: submission.assignmentId });
  }

  async function handleReanalyze() {
    if (!assignment) return;
    await api.reanalyze(assignment.id);
    await refreshData(assignment.id);
    startTraceStream({ assignmentId: assignment.id });
  }

  async function handleApprove(id: string, body: ApproveBody) {
    const { submission } = await api.approve(id, body);
    setSubmissions((prev) => prev.map((s) => (s.id === id ? submission : s)));
    startTraceStream({ submissionId: id, assignmentId: submission.assignmentId });
  }

  async function handleResolveFlag(flagId: string) {
    await api.resolveFlag(flagId);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            flags: prev.flags.map((f) =>
              f.id === flagId ? { ...f, resolved: true } : f
            ),
          }
        : prev
    );
    if (activeFlag?.id === flagId) {
      setActiveFlag(null);
    }
  }

  function handleSelectFlag(flag: ConsistencyFlag | null) {
    setActiveFlag(flag);
    if (flag) {
      setFilter("all");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-slate-500">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        <span>Hoca paneli ve ödev verileri yükleniyor...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        <h2 className="font-bold">Veriler yüklenirken bir sorun oluştu</h2>
        <p className="mt-1 text-rose-800">{error}</p>
        <button
          type="button"
          onClick={loadInitial}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Tekrar Dene
        </button>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="space-y-4">
        {showHowItWorks && (
          <HowItWorksCard onDismiss={() => setShowHowItWorks(false)} />
        )}
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="text-base font-bold text-slate-900">
            Henüz tanımlı bir ödev bulunmuyor
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 sm:text-sm">
            Veritabanı şu an boş. Demo ödevini ve örnek öğrencileri yüklemek için sunucuda{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-indigo-700">
              npm run seed
            </code>{" "}
            çalıştırıldıktan sonra sayfayı yenileyebilirsiniz.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={loadInitial}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Sayfayı Yenile
            </button>
            <Link
              href="/about"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Sistem Mimarisini İncele
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const latestErrorBySubmission = new Map<string, string>();
  for (const tr of traces) {
    if (tr.status === "error" || tr.kind === "error") {
      const key = (tr as TraceEvent & { submissionId?: string }).submissionId;
      if (key) latestErrorBySubmission.set(key, tr.summary);
    }
  }

  const pendingCount = submissions.filter((s) => s.approvalStatus === "pending").length;
  const approvedCount = submissions.filter((s) => s.approvalStatus === "approved").length;
  const filteredSubmissions = submissions.filter((s) => {
    if (filter === "pending") return s.approvalStatus === "pending";
    if (filter === "approved") return s.approvalStatus === "approved";
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Kapatılabilir Jüri / Kullanıcı Rehberi */}
      {showHowItWorks && (
        <HowItWorksCard onDismiss={() => setShowHowItWorks(false)} />
      )}

      {/* Ödev Özeti */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              Aktif Ödev
            </span>
            <h1 className="mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl">
              {assignment.title}
            </h1>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              {assignment.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!showHowItWorks && (
              <button
                type="button"
                onClick={() => setShowHowItWorks(true)}
                className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Nasıl Çalışır?
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRubric((prev) => !prev)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {showRubric ? "Rubric & Testleri Gizle" : "Rubric & Gizli Testler"}
            </button>
          </div>
        </div>

        {showRubric && (
          <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Değerlendirme Rubriği
              </h3>
              <ul className="space-y-2">
                {assignment.rubric.map((r) => (
                  <li
                    key={r.criterion}
                    className="rounded-xl bg-slate-50 p-3 text-xs ring-1 ring-slate-200"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-900">
                      <span>{r.criterion}</span>
                      <span className="text-indigo-700">{r.max} puan</span>
                    </div>
                    <p className="mt-1 text-slate-600">{r.description}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Gizli Testler (test_hidden.py)
              </h3>
              <pre className="max-h-64 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-slate-100">
                {assignment.hiddenTests}
              </pre>
            </div>
          </div>
        )}
      </section>

      {/* Üst Grid: Yeni Teslim + Canlı Agent İzleri */}
      <div className="grid gap-6 lg:grid-cols-2">
        <NewSubmissionForm
          assignmentId={assignment.id}
          onSubmit={handleNewSubmission}
        />
        <TracePanel
          traces={traces}
          isLive={isStreamLive}
          onClear={() => setTraces([])}
        />
      </div>

      {/* Tutarlılık Uyarıları */}
      {analysis && analysis.flags.length > 0 && (
        <FlagsPanel
          flags={analysis.flags}
          activeFlagId={activeFlag?.id ?? null}
          onSelectFlag={handleSelectFlag}
          onResolveFlag={handleResolveFlag}
        />
      )}

      {/* Sınıf Özeti + Sonraki Dersin İlk 10 Dakikası */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ClassSummary analysis={analysis} onReanalyze={handleReanalyze} />
        <NextLessonCard nextLesson={analysis?.nextLesson ?? null} />
      </div>

      {/* Öğrenci Teslimleri Listesi */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Öğrenci Teslimleri ({filteredSubmissions.length})
            </h2>
            {activeFlag && (
              <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
                Vurgulanan: {activeFlag.studentNames.join(" & ")}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-lg px-3 py-1.5 transition ${
                filter === "all"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Tümü ({submissions.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("pending")}
              className={`rounded-lg px-3 py-1.5 transition ${
                filter === "pending"
                  ? "bg-white text-amber-800 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Onay Bekleyenler ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("approved")}
              className={`rounded-lg px-3 py-1.5 transition ${
                filter === "approved"
                  ? "bg-white text-emerald-800 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Onaylananlar ({approvedCount})
            </button>
          </div>
        </div>

        {filteredSubmissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {filter === "pending"
              ? "Onay bekleyen teslim kalmadı."
              : filter === "approved"
                ? "Henüz onaylanmış teslim yok."
                : "Henüz öğrenci teslimi yok. Yukarıdaki formdan örnek kodla ilk teslimi başlatabilirsiniz."}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredSubmissions.map((sub) => (
              <ScoreReviewRow
                key={sub.id}
                submission={sub}
                highlighted={activeFlag?.submissionIds.includes(sub.id) ?? false}
                onApprove={handleApprove}
                onRetry={handleRetry}
                lastErrorSummary={latestErrorBySubmission.get(sub.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
