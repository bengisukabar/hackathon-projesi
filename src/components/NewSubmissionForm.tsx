"use client";

import { useState } from "react";
import type { CreateSubmissionBody } from "@/lib/types";

interface NewSubmissionFormProps {
  assignmentId: string;
  onSubmit: (body: CreateSubmissionBody) => Promise<void>;
}

const DEMO_CODE = `def fib(n):
    if n == 0:
        return 0
    return fib(n - 1) + fib(n - 2)
`;

export function NewSubmissionForm({
  assignmentId,
  onSubmit,
}: NewSubmissionFormProps) {
  const [tab, setTab] = useState<"paste" | "repo">("paste");
  const [studentName, setStudentName] = useState("");
  const [code, setCode] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = studentName.trim();
    if (!trimmedName) {
      setError("Öğrenci adı zorunludur.");
      return;
    }
    if (tab === "paste" && !code.trim()) {
      setError("Lütfen değerlendirilecek Python kodunu yapıştırın.");
      return;
    }
    if (tab === "repo" && !repoUrl.trim().startsWith("https://github.com/")) {
      setError("Geçerli bir GitHub URL'si girin (https://github.com/...).");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        assignmentId,
        studentName: trimmedName,
        ...(tab === "paste" ? { code } : { repoUrl: repoUrl.trim() }),
      });
      setStudentName("");
      setCode("");
      setRepoUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Teslim gönderilemedi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            Yeni Teslim Değerlendir
          </h2>
          <p className="text-xs text-slate-500">
            Grader Agent kodu sandbox&apos;ta test eder, ardından Analyzer sınıfı günceller.
          </p>
        </div>

        <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab("paste")}
            className={`rounded-lg px-3 py-1.5 transition ${
              tab === "paste"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Kodu Yapıştır
          </button>
          <button
            type="button"
            onClick={() => setTab("repo")}
            className={`rounded-lg px-3 py-1.5 transition ${
              tab === "repo"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Repo URL
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Öğrenci Adı
          </label>
          <input
            type="text"
            maxLength={60}
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Örn: Deniz Kara"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {tab === "paste" ? (
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Python Kodu (fib.py)
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!studentName) setStudentName("Canlı Demo Öğrencisi");
                  setCode(DEMO_CODE);
                }}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                Örnek kod doldur
              </button>
            </div>
            <textarea
              rows={5}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="def fib(n): ..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              GitHub Repo URL
            </label>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/kullanici/fib-odevi"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {submitting && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          )}
          {submitting ? "Agent Başlatılıyor..." : "Değerlendirmeyi Başlat"}
        </button>
      </form>
    </section>
  );
}
