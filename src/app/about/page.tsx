import Link from "next/link";
import { cookies } from "next/headers";
import { verifySession, SESSION_COOKIE } from "@/lib/auth";

const DIFFERENTIATORS = [
  {
    badge: "1. Mekanizma",
    title: "Agent'ın agent'ı denetlemesi",
    desc: "Analyzer Agent, aynı hata etiketine ve aynı test sonucuna sahip öğrencilerin puanlarını karşılaştırır. Fark ≥ 10 ise hocaya tutarlılık uyarısı (flag) çıkarır.",
    accent: "text-rose-700",
  },
  {
    badge: "2. Mekanizma",
    title: "Human-in-the-loop (hoca onayı)",
    desc: "AI notu öğrenciye asla doğrudan gitmez. Hoca kriter kanıtlarını inceler, puanı onaylar veya gerekçe yazarak düzeltir. Coach sadece onaydan sonra çalışır.",
    accent: "text-ink",
  },
  {
    badge: "3. Mekanizma",
    title: "Sonraki dersin ilk 10 dakikası",
    desc: "Analyzer yalnızca hata yüzdesi vermez; en sık 1–2 kavram yanılgısı için dakika dakika ders planı ve tahtada çözülecek hazır bir edge-case örneği üretir.",
    accent: "text-analyzer",
  },
];

const SECURITY_ITEMS = [
  {
    title: "İzole Docker sandbox",
    detail:
      "--network none, --memory 256m, --cpus 1, --pids-limit 64, --read-only, non-root kullanıcı ve 30 sn timeout.",
  },
  {
    title: "Repo & dosya güvenliği",
    detail:
      "Yalnızca https://github.com/ URL'leri kabul edilir (5MB limit); dosya okumaları çalışma klasörüne hapsedilir (path traversal engelli).",
  },
  {
    title: "Girdi & hız koruması",
    detail:
      "Kod ≤ 50KB, ad ≤ 60 karakter, parametreli SQLite sorguları ve IP başına dakikada 10 teslim rate-limit.",
  },
  {
    title: "Bilinçli demo kararı (giriş yok)",
    detail:
      "Jüri ön incelemesinde vakit kaybı olmaması için giriş ekranı konulmadı; üretimde hoca hesabı ve öğrenci bazlı erişim token'ı eklenir.",
  },
];

const AGENTS = [
  {
    no: "Agent 1",
    name: "Grader",
    scope: "teslim başına",
    accent: "text-grader",
    heading: "Kanıtlı kod değerlendirme",
    tools: [
      ["fetch_code", "repo klonla veya yapıştırılan kodu al"],
      ["read_file", "kodun satırlarını incele"],
      ["run_tests", "Docker sandbox'ta gizli pytest"],
      ["score_criterion", "dosya:satır kanıtlı puanlama"],
    ],
    foot: "Docker · grader-python · ağ kapalı · 256MB · 30s",
    footTerminal: true,
  },
  {
    no: "Agent 2",
    name: "Analyzer",
    scope: "sınıf geneli",
    accent: "text-analyzer",
    heading: "Sınıf analizi & öz-denetim",
    tools: [
      ["get_all_submissions", "tüm puanlı teslimleri oku"],
      ["compare_scores", "aynı hatadaki puan farklarını denetle"],
      ["save_analysis", "hata kümeleri, flag'ler, İlk 10 dakika"],
    ],
    foot: "Çıktı: tutarlılık bayrakları + dakika dakika ders başlangıç planı",
  },
  {
    no: "Durak",
    name: "Human-in-the-loop",
    scope: "zorunlu durak",
    accent: "text-stone-700",
    heading: "Hoca inceleme & onayı",
    tools: [
      ["", "kriter puanlarını ve kod satırı kanıtlarını doğrular"],
      ["", "tutarlılık bayrağı olan öğrencileri karşılaştırır"],
      ["", "puanı aynen onaylar veya hoca notuyla düzeltir"],
      ["", "onay verilmeden öğrenci notu ve koçluğu açılmaz"],
    ],
    foot: "POST /api/submissions/:id/approve",
    footMono: true,
  },
  {
    no: "Agent 3",
    name: "Coach",
    scope: "öğrenci başına",
    accent: "text-coach",
    heading: "Kişiselleştirilmiş Socratic koçluk",
    tools: [
      ["get_submission", "hocanın final puanını ve notunu alır"],
      ["get_class_context", "sınıf kümelerini (isim vermeden) okur"],
      ["save_feedback", "3 kademeli ipucu + pratik görevi"],
    ],
    foot: "İlke: çözüm kodunu doğrudan vermez; 1 → 2 → 3 kademeli ipucu açtırır",
  },
];

export default async function AboutPage() {
  // Öğrenci rolünde hoca paneline giden butonu gizle.
  const user = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  const isStudent = user?.role === "student";
  return (
    <div className="space-y-12 pb-8">
      {/* Üst Başlık */}
      <section className="border-b border-stone-300 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="font-serif text-3xl font-semibold leading-tight text-stone-900 sm:text-4xl">
              Multi-agent sistem mimarisi
            </h1>
            <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-stone-500">
              Ders Asistanı · GDG on Campus Yaşar — Agentic Hackathon
            </p>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-600">
              Programlama ödevlerini yalnızca puanlayan değil; kodları izole
              sandbox&apos;ta test eden, sınıf genelinde kendi tutarlılığını
              denetleyen ve hoca onayından sonra öğrenciye Socratic koçluk sunan
              3 agent&apos;lı eğitim ekosistemi.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {!isStudent && (
              <Link
                href="/teacher"
                className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink-hover"
              >
                Hoca panelini aç
              </Link>
            )}
            <Link
              href="/student"
              className="rounded-md border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              Öğrenci panelini aç
            </Link>
          </div>
        </div>
      </section>

      {/* Agent Akışı */}
      <section>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-stone-900">
            Uçtan uca agent akışı
          </h2>
          <span className="font-mono text-xs text-stone-500">
            Next.js 14 · SQLite · Docker
          </span>
        </div>
        <p className="mb-5 max-w-3xl text-sm leading-relaxed text-stone-600">
          Her agent kendi tool setini çağırır, ortak SQLite veritabanına yazar ve
          her adımı SSE üzerinden canlı yayınlar.
        </p>

        <div className="grid gap-4 lg:grid-cols-4">
          {AGENTS.map((a, i) => (
            <div
              key={a.name}
              className="relative flex flex-col rounded-md border border-stone-300 bg-surface p-4"
            >
              {i > 0 && (
                <span className="pointer-events-none absolute -left-2.5 top-1/2 hidden -translate-y-1/2 text-stone-400 lg:block">
                  →
                </span>
              )}
              <div className="flex items-baseline justify-between gap-2">
                <span className={`text-sm font-semibold ${a.accent}`}>
                  {a.name}
                </span>
                <span className="font-mono text-[11px] text-stone-500">
                  {a.scope}
                </span>
              </div>
              <h3 className="mt-1 font-serif text-base font-semibold text-stone-900">
                {a.heading}
              </h3>

              <ul className="mt-3 flex-1 space-y-1.5 text-xs text-stone-600">
                {a.tools.map(([tool, note], idx) => (
                  <li key={idx}>
                    {tool && (
                      <code className="mr-1 font-mono text-[11px] text-ink">
                        {tool}
                      </code>
                    )}
                    {note}
                  </li>
                ))}
              </ul>

              {a.footTerminal ? (
                <div className="mt-4 rounded-md border border-term-line bg-term px-3 py-2 font-mono text-[11px] text-stone-300">
                  {a.foot}
                </div>
              ) : a.footMono ? (
                <code className="mt-4 block rounded border border-stone-200 bg-paper px-2 py-1.5 font-mono text-[11px] text-ink">
                  {a.foot}
                </code>
              ) : (
                <p className="mt-4 border-t border-stone-200 pt-3 text-xs text-stone-600">
                  {a.foot}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Ortak altyapı */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="overflow-hidden rounded-md border border-term-line bg-term text-stone-200">
            <div className="flex items-center justify-between border-b border-term-line px-4 py-2.5">
              <span className="text-xs uppercase tracking-[0.14em] text-stone-400">
                ortak durum &amp; hafıza katmanı
              </span>
              <code className="font-mono text-[11px] text-stone-400">
                SQLite (WAL)
              </code>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-stone-400">
                Üç agent serbest metin yerine yapısal 5 tablo üzerinden haberleşir:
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
                    className="rounded bg-term-raised px-2 py-1 text-stone-300 ring-1 ring-term-line"
                  >
                    {tbl}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-md border border-stone-300 bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                canlı gözlemlenebilirlik
              </span>
              <code className="font-mono text-[11px] text-stone-500">
                SSE / EventSource
              </code>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Ortak <code className="font-mono text-xs text-ink">runner.ts</code>{" "}
              döngüsü her <code className="font-mono text-xs text-stone-700">thought</code>,{" "}
              <code className="font-mono text-xs text-stone-700">tool_call</code>,{" "}
              <code className="font-mono text-xs text-stone-700">tool_result</code> ve{" "}
              <code className="font-mono text-xs text-stone-700">error</code> olayını{" "}
              <code className="font-mono text-xs text-stone-700">agent_traces</code>{" "}
              tablosuna yazar; <code className="font-mono text-xs text-ink">/api/traces/stream</code>{" "}
              Hoca Paneline canlı aktarır.
            </p>
          </div>
        </div>
      </section>

      {/* 3 Mekanizma */}
      <section>
        <h2 className="font-serif text-2xl font-semibold text-stone-900">
          Projeyi sıradan bir sohbet botundan ayıran 3 mekanizma
        </h2>
        <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-3">
          {DIFFERENTIATORS.map((item) => (
            <div key={item.title} className="border-t border-stone-300 pt-3">
              <span
                className={`text-xs font-semibold uppercase tracking-[0.14em] ${item.accent}`}
              >
                {item.badge}
              </span>
              <h3 className="mt-1.5 font-serif text-lg font-semibold text-stone-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Güvenlik */}
      <section>
        <h2 className="font-serif text-2xl font-semibold text-stone-900">
          Güvenlik önlemleri &amp; tasarım kararları
        </h2>
        <div className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {SECURITY_ITEMS.map((item) => (
            <div key={item.title} className="border-t border-stone-300 pt-3">
              <h3 className="font-serif text-base font-semibold text-stone-900">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
