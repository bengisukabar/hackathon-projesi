"use client";

import Link from "next/link";

interface HowItWorksCardProps {
  onDismiss: () => void;
}

const FLOW = [
  { label: "Teslim", note: "kod veya repo" },
  { label: "Grader", note: "sandbox testi + kanıtlı puan", accent: "text-grader" },
  { label: "Analyzer", note: "tutarlılık + İlk 10 dakika", accent: "text-analyzer" },
  { label: "Hoca onayı", note: "puanı onaylar / düzeltir" },
  { label: "Coach", note: "Socratic ipuçları", accent: "text-coach" },
];

export function HowItWorksCard({ onDismiss }: HowItWorksCardProps) {
  return (
    <section className="rounded-md border border-stone-300 bg-surface px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
            Nasıl çalışır
          </span>
          {FLOW.map((step, i) => (
            <span key={step.label} className="inline-flex items-center gap-2">
              {i > 0 && <span className="text-stone-400">→</span>}
              <span className="inline-flex items-baseline gap-1.5">
                <span className={`font-semibold ${step.accent ?? "text-stone-900"}`}>
                  {step.label}
                </span>
                <span className="hidden text-xs text-stone-500 md:inline">
                  {step.note}
                </span>
              </span>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs">
          <Link
            href="/about"
            className="font-medium text-ink underline-offset-4 hover:underline"
          >
            Mimari diyagram
          </Link>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Nasıl çalışır satırını gizle"
            className="font-medium text-stone-500 hover:text-stone-900"
          >
            Gizle
          </button>
        </div>
      </div>
    </section>
  );
}
