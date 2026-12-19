"use client";

import { useState } from "react";
import type { CreateSubmissionBody } from "@/lib/types";

interface NewSubmissionFormProps {
  assignmentId: string;
  onSubmit: (body: CreateSubmissionBody) => Promise<void>;
}

// demo/live/fib.py içeriği (yalnızca formu doldurur, sabit AI yanıtı değildir)
const DEMO_LIVE_CODE = `def fib(n):
    if n < 2:
        return n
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
    <section className="rounded-md border border-stone-300 bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold text-stone-900">
            Yeni teslim değerlendir
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Grader kodu sandbox&apos;ta test eder, ardından Analyzer sınıfı günceller.
          </p>
        </div>

        <div className="flex gap-4 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTab("paste")}
            className={`border-b-2 pb-1 transition-colors ${
              tab === "paste"
                ? "border-ink text-ink"
                : "border-transparent text-stone-500 hover:text-stone-900"
            }`}
          >
            Kodu yapıştır
          </button>
          <button
            type="button"
            onClick={() => setTab("repo")}
            className={`border-b-2 pb-1 transition-colors ${
              tab === "repo"
                ? "border-ink text-ink"
                : "border-transparent text-stone-500 hover:text-stone-900"
            }`}
          >
            Repo URL
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-700">
            Öğrenci adı
          </label>
          <input
            type="text"
            maxLength={60}
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Örn: Deniz Kara"
            className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
          />
        </div>

        {tab === "paste" ? (
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-stone-700">
                Python kodu · fib.py
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!studentName.trim()) setStudentName("Canlı Demo");
                  setCode(DEMO_LIVE_CODE);
                }}
                className="font-medium text-ink underline-offset-4 hover:underline"
              >
                Örnek kodu doldur
              </button>
            </div>
            <textarea
              rows={5}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="def fib(n): ..."
              className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 font-mono text-xs outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
            />
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              GitHub repo URL
            </label>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/kullanici/fib-odevi"
              className="w-full rounded-md border border-stone-300 bg-paper px-3 py-2 text-sm outline-none transition focus:border-ink focus:ring-2 focus:ring-ink/15"
            />
          </div>
        )}

        {error && (
          <div className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ink-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {submitting && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          )}
          {submitting ? "Agent başlatılıyor…" : "Değerlendirmeyi başlat"}
        </button>
      </form>
    </section>
  );
}
