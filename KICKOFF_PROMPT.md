# Claude Code prompt'ları

## Kişi A — Backend (önce bunu ver)
CLAUDE.md'yi oku. `src/lib/types.ts`, `api.ts`, `mock.ts` ve `demo/` klasörü hazır, bunlara dokunma (types.ts değişirse önce bana sor). Sırayla ilerle, her adım sonunda dur ve özetle:
1. Next.js 14 projesini mevcut dosyaları koruyarak bu klasöre kur (TypeScript, Tailwind, App Router, src/ dizini). `better-sqlite3` ekle. `src/lib/db.ts`: `data/app.db`, `db/schema.sql`'i açılışta çalıştır, JSON alanlar için yardımcılar.
2. `src/lib/llm.ts` (sağlayıcı: ____ ) ve `src/agents/runner.ts`.
3. `src/lib/sandbox.ts`, `src/lib/git.ts`, `src/agents/grader.ts`, `src/agents/pipeline.ts`.
4. types.ts'teki endpoint'ler + SSE (`/api/traces/stream`, 500 ms poll ile agent_traces'ten yeni satırları gönder).
5. `src/lib/seed.ts` + `npm run seed`.
6. `analyzer.ts`, ardından `coach.ts`.

## Kişi B — UI (Kişi A 1. adımı push edince)
CLAUDE.md'nin "Ekranlar" bölümünü uygula. Veriye SADECE `src/lib/api.ts` ile eriş; `.env.local` içinde `NEXT_PUBLIC_USE_MOCK=1` ile mock veriyle geliştir. Sıra:
1. Üst menü (Hoca Paneli / Öğrenci Paneli), layout, renk sistemi.
2. `TracePanel` (`api.streamTraces`): agent'a göre renk, tool ikonu, running durumunda spinner, tıklanınca input/output detayı. Demonun yıldızı bu.
3. `NewSubmissionForm` (Repo URL / Kodu Yapıştır sekmeleri).
4. `ScoreReviewRow` (açılır kriter detayı ve kanıtlar, puan düzenleme + not, "Onayla ve Koçu Tetikle").
5. `ClassSummary`, `NextLessonCard`, `FlagsPanel` (uyarıya tıklanınca ilgili satırlar vurgulansın).
6. Öğrenci Paneli + `CoachPanel` (ipuçları tek tek açılır).
7. Mobil uyum kontrolü.
