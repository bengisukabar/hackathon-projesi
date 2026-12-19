import Link from "next/link";

const DIFFERENTIATORS = [
  {
    badge: "1. Mekanizma",
    title: "Agent'ın Agent'ı Denetlemesi",
    desc: "Analyzer Agent, aynı hata etiketine ve aynı test sonucuna sahip öğrencilerin puanlarını karşılaştırır. Fark ≥ 10 ise hocaya Tutarlılık Uyarısı (Flag) çıkarır.",
    accent: "border-rose-200 bg-rose-50/60 text-rose-900",
    pill: "bg-rose-600 text-white",
  },
  {
    badge: "2. Mekanizma",
    title: "Human-in-the-Loop (Hoca Onayı)",
    desc: "AI notu öğrenciye asla doğrudan gitmez. Hoca kriter kanıtlarını inceler, puanı onaylar veya gerekçe yazarak düzeltir. Coach sadece onaydan sonra çalışır.",
    accent: "border-indigo-200 bg-indigo-50/60 text-indigo-950",
    pill: "bg-indigo-600 text-white",
  },
  {
    badge: "3. Mekanizma",
    title: "Sonraki Dersin İlk 10 Dakikası",
    desc: "Analyzer yalnızca hata yüzdesi vermez; en sık 1–2 kavram yanılgısı için dakika dakika ders planı ve tahtada çözülecek hazır bir edge-case örneği üretir.",
    accent: "border-amber-200 bg-amber-50/60 text-amber-950",
    pill: "bg-amber-500 text-white",
  },
];

const SECURITY_ITEMS = [
  {
    title: "İzole Docker Sandbox",
    detail:
      "--network none, --memory 256m, --cpus 1, --pids-limit 64, --read-only, non-root kullanıcı ve 30 sn timeout.",
  },
  {
    title: "Repo & Dosya Güvenliği",
    detail:
      "Yalnızca https://github.com/ URL'leri kabul edilir (5MB limit); dosya okumaları çalışma klasörüne hapsedilir (path traversal engelli).",
  },
  {
    title: "Girdi & Hız Koruması",
    detail:
      "Kod ≤ 50KB, ad ≤ 60 karakter, parametreli SQLite sorguları ve IP başına dakikada 10 teslim rate-limit.",
  },
  {
    title: "Bilinçli Demo Kararı (Giriş Yok)",
    detail:
      "Jüri ön incelemesinde vakit kaybı olmaması için giriş ekranı konulmadı; üretimde hoca hesabı ve öğrenci bazlı erişim token'ı eklenir.",
  },
];

export default function AboutPage() {
  return (
    <div className="space-y-8 pb-6">
      {/* Üst Başlık */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              GDG on Campus Yaşar • Agentic Hackathon
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Ders Asistanı — Multi-Agent Sistem Mimarisi
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Programlama ödevlerini yalnızca puanlayan değil; kodları izole sandbox&apos;ta test eden, sınıf genelinde kendi tutarlılığını denetleyen ve hoca onayından sonra öğrenciye Socratic koçluk sunan 3 agent&apos;lı eğitim ekosistemi.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/teacher"
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
            >
              Hoca Panelini Aç
            </Link>
            <Link
              href="/student"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:text-sm"
            >
              Öğrenci Panelini Aç
            </Link>
          </div>
        </div>
      </section>

      {/* Görsel Multi-Agent Akış Diyagramı */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
              Uçtan Uca Agent Akış Diyagramı
            </h2>
            <p className="text-xs text-slate-500 sm:text-sm">
              Her agent kendi tool setini çağırır, ortak SQLite veritabanına yazar ve her adımı SSE üzerinden canlı yayınlar.
            </p>
          </div>
          <span className="rounded-lg bg-slate-100 px-3 py-1 font-mono text-xs font-semibold text-slate-700">
            Next.js 14 + SQLite + Docker
          </span>
        </div>

        {/* Ana Yatay/Dikey Akış */}
        <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-stretch">
          {/* 1. GRADER */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  Agent 1 • Grader
                </span>
                <span className="text-[11px] font-semibold text-indigo-700">
                  Teslim başına
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Kanıtlı Kod Değerlendirme
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-indigo-700">
                    fetch_code
                  </code>{" "}
                  Repo klonla veya yapıştırılan kodu al
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-indigo-700">
                    read_file
                  </code>{" "}
                  Kodun satırlarını incele
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-indigo-700">
                    run_tests
                  </code>{" "}
                  Docker sandbox&apos;ta gizli pytest
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-indigo-700">
                    score_criterion
                  </code>{" "}
                  Dosya:satır kanıtlı puanlama
                </li>
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-indigo-200 bg-slate-900 px-3 py-2 text-[11px] text-slate-100">
              <div className="font-bold text-indigo-300">🐳 Docker Sandbox</div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-300">
                grader-python • ağ kapalı • 256MB • 30s
              </div>
            </div>
          </div>

          <FlowArrow label="otomatik" />

          {/* 2. ANALYZER */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-amber-200 bg-amber-50/50 p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                  Agent 2 • Analyzer
                </span>
                <span className="text-[11px] font-semibold text-amber-800">
                  Sınıf geneli
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Sınıf Analizi &amp; Öz-Denetim
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-amber-800">
                    get_all_submissions
                  </code>{" "}
                  Tüm puanlı teslimleri oku
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-amber-800">
                    compare_scores
                  </code>{" "}
                  Aynı hatadaki puan farklarını denetle
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-amber-800">
                    save_analysis
                  </code>{" "}
                  Hata kümeleri, Flag&apos;ler ve İlk 10 Dakika kartı
                </li>
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-white px-3 py-2 text-[11px] text-amber-950">
              <span className="font-bold">Çıktı:</span> Tutarlılık bayrakları +
              dakika dakika ders başlangıç planı
            </div>
          </div>

          <FlowArrow label="onay kapısı" />

          {/* 3. HUMAN IN THE LOOP */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-dashed border-slate-400 bg-slate-50 p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                  Human-in-the-Loop
                </span>
                <span className="text-[11px] font-semibold text-slate-600">
                  Zorunlu durak
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Hoca İnceleme &amp; Onayı
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                <li>• Kriter puanlarını ve kod satırı kanıtlarını doğrular</li>
                <li>• Tutarlılık bayrağı olan öğrencileri karşılaştırır</li>
                <li>• Puanı aynen onaylar veya hoca notuyla düzeltir</li>
                <li>• Onay verilmeden öğrenci notu ve koçluğu açılmaz</li>
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700">
              <code className="font-mono font-bold text-indigo-700">
                POST /api/submissions/:id/approve
              </code>
            </div>
          </div>

          <FlowArrow label="onay sonrası" />

          {/* 4. COACH */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  Agent 3 • Coach
                </span>
                <span className="text-[11px] font-semibold text-emerald-800">
                  Öğrenci başına
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Kişiselleştirilmiş Socratic Koçluk
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-emerald-700">
                    get_submission
                  </code>{" "}
                  Hocanın final puanını ve notunu alır
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-emerald-700">
                    get_class_context
                  </code>{" "}
                  Sınıf kümelerini (isim vermeden) okur
                </li>
                <li>
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-emerald-700">
                    save_feedback
                  </code>{" "}
                  3 kademeli ipucu + pratik görevi
                </li>
              </ul>
            </div>

            <div className="mt-4 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-[11px] text-emerald-950">
              <span className="font-bold">İlke:</span> Çözüm kodunu doğrudan
              vermez; 1 → 2 → 3 kademeli ipucu açtırır.
            </div>
          </div>
        </div>

        {/* Alt Ortak Altyapı Katmanı */}
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-sky-300">
                Ortak Durum &amp; Hafıza Katmanı
              </span>
              <code className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                SQLite (WAL)
              </code>
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              Üç agent birbiriyle serbest metin yerine yapısal 5 tablo üzerinden haberleşir:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
              {[
                "assignments",
                "submissions",
                "agent_traces",
                "class_analysis",
                "coach_feedback",
              ].map((tbl) => (
                <span
                  key={tbl}
                  className="rounded-md bg-slate-800 px-2 py-1 text-sky-200 ring-1 ring-slate-700"
                >
                  {tbl}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                Canlı Gözlemlenebilirlik (TracePanel)
              </span>
              <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200">
                SSE / EventSource
              </code>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Ortak <code className="font-mono text-slate-800">runner.ts</code> döngüsü her{" "}
              <code className="font-mono text-slate-800">thought</code>,{" "}
              <code className="font-mono text-slate-800">tool_call</code>,{" "}
              <code className="font-mono text-slate-800">tool_result</code> ve{" "}
              <code className="font-mono text-slate-800">error</code> olayını{" "}
              <code className="font-mono text-slate-800">agent_traces</code> tablosuna yazar;{" "}
              <code className="font-mono text-slate-800">/api/traces/stream</code> Hoca Paneline canlı aktarır.
            </p>
          </div>
        </div>
      </section>

      {/* Sohbet Botundan Ayıran 3 Mekanizma */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Projeyi Sıradan Bir Sohbet Botundan Ayıran 3 Mekanizma
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {DIFFERENTIATORS.map((item) => (
            <div
              key={item.title}
              className={`rounded-2xl border p-5 shadow-sm ${item.accent}`}
            >
              <span
                className={`inline-block rounded-lg px-2.5 py-0.5 text-xs font-bold ${item.pill}`}
              >
                {item.badge}
              </span>
              <h3 className="mt-3 text-base font-bold">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed opacity-90 sm:text-sm">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Güvenlik & Mimari Kararlar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">
          Güvenlik Önlemleri &amp; Tasarım Kararları
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {SECURITY_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function FlowArrow({ label }: { label: string }) {
  return (
    <div className="flex flex-row items-center justify-center gap-1.5 py-1 text-slate-400 lg:flex-col lg:py-0">
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
        {label}
      </span>
      <span className="text-lg font-bold text-indigo-500 lg:hidden">↓</span>
      <span className="hidden text-xl font-bold text-indigo-500 lg:inline">→</span>
    </div>
  );
}
