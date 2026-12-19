"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const list = await api.listAssignments();
        if (!active || list.length === 0) return;
        const first = list[0];
        setAssignment(first);
        await refreshData(first.id);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Veriler yüklenemedi.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
      streamCleanupRef.current?.();
    };
  }, [refreshData]);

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
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        Hoca paneli yükleniyor...
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {error ?? "Aktif ödev bulunamadı."}
      </div>
    );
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

          <button
            type="button"
            onClick={() => setShowRubric((prev) => !prev)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {showRubric ? "Rubric & Testleri Gizle" : "Rubric & Gizli Testler"}
          </button>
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
        <ClassSummary analysis={analysis} />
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

          {/* Onay Durumu Filtresi */}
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
                : "Henüz teslim bulunmuyor."}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredSubmissions.map((sub) => (
              <ScoreReviewRow
                key={sub.id}
                submission={sub}
                highlighted={activeFlag?.submissionIds.includes(sub.id) ?? false}
                onApprove={handleApprove}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
