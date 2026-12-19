"use client";

import Link from "next/link";

interface HowItWorksCardProps {
  onDismiss: () => void;
}

const STEPS = [
  {
    num: "1",
    title: "Teslim Ekle",
    desc: "Öğrenci kodunu yapıştırın (tek tıkla örnek kod doldurulabilir) veya GitHub repo URL'si girin.",
    color: "bg-indigo-600",
  },
  {
    num: "2",
    title: "Agent'lar Değerlendirir",
    desc: "Grader kodu izole Docker sandbox'ta test edip kanıtlı puanlar; Analyzer sınıfı tarayıp tutarlılık uyarısı ve ilk 10 dakika planı çıkarır.",
    color: "bg-amber-500",
  },
  {
    num: "3",
    title: "Onayla, Koç Devreye Girer",
    desc: "AI notu doğrudan gitmez. Hoca puanı onaylar veya düzeltir; Coach sadece onaydan sonra öğrenciye Socratic ipuçları üretir.",
    color: "bg-emerald-600",
  },
];

export function HowItWorksCard({ onDismiss }: HowItWorksCardProps) {
  return (
    <section className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-white to-emerald-50/70 p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
            Nasıl Çalışır?
          </span>
          <span className="text-xs font-medium text-slate-600">
            3 Adımda Multi-Agent Değerlendirme Akışı
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/about"
            className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            Mimari Diyagram →
          </Link>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Nasıl çalışır kartını kapat"
            className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
          >
            Gizle ✕
          </button>
        </div>
      </div>

      <div className="mt-3.5 grid gap-3 md:grid-cols-3">
        {STEPS.map((step) => (
          <div
            key={step.num}
            className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white/90 p-3"
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${step.color}`}
            >
              {step.num}
            </span>
            <div>
              <h3 className="text-xs font-bold text-slate-900 sm:text-sm">
                {step.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {step.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
