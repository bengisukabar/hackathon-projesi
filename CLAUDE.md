# Ders Asistanı — Proje Spesifikasyonu (KİLİTLİ MİMARİ, 12:50)

GDG Agentic Hackathon (tema: Eğitim). Teslim 19:00. Canlı: http://groupX.gdgoncampusyu.com
2 kişilik takım. **Kişi A:** backend + agent'lar + deploy. **Kişi B:** UI + demo verisi.

Hoca programlama ödevlerini değerlendirirken üç agent birlikte çalışır. Grader her teslimi puanlar, Analyzer tüm sınıfı okuyup Grader'ı denetler ve hocaya ders önerisi çıkarır, Coach ise hoca onayından sonra öğrenciye kişisel koçluk yapar.

## Projeyi sohbet botundan ayıran 3 mekanizma
1. **Agent'ın agent'ı denetlemesi:** Analyzer aynı hata etiketine sahip teslimlerin puanlarını karşılaştırır. Fark belirginse (test sonucu aynı, puan farkı ≥ 10) hocaya bir tutarlılık uyarısı (flag) çıkarır.
2. **Human-in-the-loop:** AI notu öğrenciye kendisi göndermez. Hoca puanı onaylar veya düzeltir (düzeltmede not zorunlu). Coach sadece onaydan sonra ve hocanın son notunu baz alarak çalışır.
3. **"Sonraki Dersin İlk 10 Dakikası" kartı:** Analyzer en sık hatalardan hocaya somut bir ders başlangıcı hazırlar: dakika dakika adımlar ve tahtada çözülecek bir edge-case örneği.

## Stack
- Next.js 14 (App Router) + TypeScript + Tailwind. UI ve API aynı uygulamada.
- **SQLite** (`better-sqlite3`), dosya: `data/app.db` (.gitignore'da). Şema: `db/schema.sql`, açılışta çalıştırılır.
- LLM: **Anthropic Claude** (resmi `@anthropic-ai/sdk`, Messages API), `src/lib/llm.ts` içinde provider-bağımsız adapter. Env: `ANTHROPIC_API_KEY` + `LLM_MODEL=claude-haiku-5-5`. Bütçe korumaları: `max_tokens` 1024, agent başına `maxSteps` 12, 429/529'da SDK ile en fazla 2 yeniden deneme.
- Sandbox: Docker `grader-python` imajı (`sandbox/Dockerfile`), ağ kapalı. Uygulama VM'de pm2 ile host üzerinde çalışır.
- **Giriş ekranı yok.** Üst menüde iki görünüm var: Hoca Paneli ve Öğrenci Paneli (jüri ön incelemede vakit kaybetmesin diye).

## API sözleşmesi
**`src/lib/types.ts` tek doğru kaynaktır.** Endpoint listesi o dosyanın sonundadır. UI veriye sadece `src/lib/api.ts` üzerinden erişir.
`src/lib/mock.ts` sadece geliştirme içindir (`NEXT_PUBLIC_USE_MOCK=1`). Sunucuda bu değişken tanımlanmaz; sabit veya sahte AI yanıtı puan kaybettirir.

## Klasör yapısı
```
src/
  app/
    page.tsx                         # → /teacher yönlendirme
    teacher/page.tsx                 # Hoca Paneli
    student/page.tsx                 # Öğrenci Paneli (?id=sub_xxx, üstte öğrenci seçici)
    api/...                          # types.ts'teki endpoint'ler
  lib/
    types.ts, api.ts, mock.ts        # sözleşme (HAZIR)
    db.ts                            # better-sqlite3 bağlantısı + şema + JSON yardımcıları
    llm.ts                           # adapter
    sandbox.ts                       # docker run
    git.ts                           # güvenli clone
    seed.ts                          # demo ödev + 5 öğrenci (demo/ klasöründen)
  agents/
    runner.ts                        # ortak agent loop
    grader.ts, analyzer.ts, coach.ts
    pipeline.ts                      # submission → grader → analyzer ; approve → coach
  components/
    TracePanel.tsx, ScoreReviewRow.tsx, FlagsPanel.tsx,
    NextLessonCard.tsx, ClassSummary.tsx, NewSubmissionForm.tsx, CoachPanel.tsx
db/schema.sql
demo/                                # ödev, gizli test, 5 öğrenci, canlı demo kodu (HAZIR, testleri doğrulandı)
sandbox/Dockerfile
deploy/
```

## Ekranlar
**Hoca Paneli (`/teacher`)**
- Üstte ödev özeti ve "Yeni Teslim Değerlendir" formu (öğrenci adı + Repo URL **veya** "Kodu Yapıştır" sekmesi).
- **TracePanel:** Agent'ların hangi tool'u ne zaman çağırdığını canlı gösterir (SSE). Agent rengi ve ikonu, tek satır özet, tıklanınca input/output detayı.
- **Sınıf Özeti + İlk 10 Dakika kartı**
- **FlagsPanel:** Tutarlılık uyarıları. Uyarıya tıklanınca ilgili öğrenci satırları vurgulanır.
- **Öğrenci listesi (ScoreReviewRow):** ad, test skoru (4/5), Grader puanı, hata etiketleri, açılır kriter bazlı puan ve kanıt, puan düzenleme kutusu, "Onayla ve Koçu Tetikle" butonu.

**Öğrenci Paneli (`/student`)**
- Üstte öğrenci seçici.
- Onay bekleniyorsa sadece "Hocanın onayı bekleniyor" ve test özeti görünür.
- Onaylıysa: onaylı puan, geçen/kalan testler, Coach alanı (özet, güçlü yanlar, puanın neden kırıldığı, ipuçları tek tek açılır: 1 → 2 → 3, pratik görevi).

## Pipeline (`agents/pipeline.ts`)
- `POST /api/submissions` → kayıt oluştur (status=queued) → **hemen dön** → arka planda: Grader → (bitince) Analyzer.
- `POST /api/submissions/:id/approve` → final_score ve approval_status kaydet → **hemen dön** → arka planda Coach.
- Aynı anda tek Grader çalışsın (basit in-memory kuyruk). Analyzer'ı art arda tetiklemeleri birleştir (debounce 5 sn).
- Hata durumunda: submission.status='failed', agent_traces'e kind='error' yaz, UI bunu gösterir.

## Ortak agent loop (`agents/runner.ts`)
```
runAgent({ agentName, assignmentId, submissionId, system, tools, handlers, userMessage, maxSteps = 12 })
  loop:
    resp = llm.chat({ system, messages, tools })
    text varsa      → trace(kind='thought', summary=ilk 160 karakter)
    her tool çağrısı → trace(kind='tool_call', input) → handler → trace(kind='tool_result', output, summary)
    finish tool'u çağrıldıysa veya tool çağrısı yoksa → trace(kind='final') → çık
    maxSteps aşıldı → trace(kind='error') → throw
```
- Tool sonucu LLM'e verilmeden önce 6KB ile kırpılır.
- Her handler, UI'da görünecek Türkçe ve kısa bir `summary` üretir ("Sandbox testi çalıştı: 2/5 geçti").
- Handler hata fırlatırsa hata mesajı tool sonucu olarak LLM'e geri verilir; agent düzeltebilir.

## Agent 1 — Grader (teslim başına)
Tools:
- `fetch_code()`: repo ise `git clone --depth 1` (sadece `https://github.com/`, 20 sn timeout, 5MB limit); paste ise kodu `fib.py` olarak yazar. Ana dosya içeriğini `submissions.code`'a kaydeder.
- `list_files()`, `read_file(path)`: çalışma klasörüne hapsedilmiş, `..` reddedilir.
- `run_tests()`: sandbox'ta gizli testleri çalıştırır, `TestResult` döner ve `submissions.test_result`'a kaydeder.
- `score_criterion(criterion, score, justification, evidence[])`: en az 1 kanıt zorunlu. Dosya kanıtında dosyanın ve satırların gerçekten var olduğu doğrulanır.
- `finish(summary, error_tags[])`: tüm rubric kriterleri puanlanmadıysa hata döner. Toplamı `grader_score`'a, kriterleri `breakdown`'a yazar, status='graded' yapar.
Etiketler sabit sözlükten seçilir: `missing_base_case, off_by_one, no_recursion, missing_input_validation, wrong_exception, poor_naming, inefficient, syntax_error`.
System prompt: önce dosyaları oku, testleri çalıştır, başarısız testin kök nedenini kodda bul, her kriter için kanıt göster, tahminle puan verme.

## Agent 2 — Analyzer (ödev başına, her Grader'dan sonra)
Tools:
- `get_all_submissions()`: graded teslimlerin özeti (ad, test sonucu, puan, kriter puanları, etiketler, onay durumu).
- `compare_scores(tag)`: o etiketi taşıyan teslimlerin kriter bazında puan tablosu.
- `save_analysis(summary, clusters[], flags[], next_lesson)`: `class_analysis`'e yeni satır ekler. Daha önce `resolved` olarak işaretlenen flag'ler (aynı tag + aynı submission set) yeniden açılmaz.
- `finish()`
Tutarlılık kuralı: Aynı etiket ve aynı test sonucuna sahip iki teslim arasında toplam veya kriter puanı farkı ≥ 10 ise flag çıkar. Mesajda öğrenci adları, puanlar ve kontrol edilmesi gereken kriter yazılsın.
İlk 10 Dakika kartı: en sık 1–2 hata kavramı, 3 adım (dakika aralıklı), tahtada çözülecek bir edge-case kodu ve soru. Öğrenci adı içermez.

## Agent 3 — Coach (onaydan sonra, teslim başına)
Tools:
- `get_submission()`: final_score, teacher_note, test sonucu, kriter puanları, etiketler, kod.
- `get_class_context()`: son analizden kümeler ("bu hatayı yapan tek sen değilsin" bağlamı için, ad vermeden).
- `save_feedback(summary, strengths[], why_points_lost[], hints[3], practice_task)`
- `finish()`
İlkeler: Çözümü veya düzeltilmiş kodu doğrudan verme (Socratic). Puan olarak her zaman hocanın final_score'unu kullan, teacher_note'u dikkate al. Pratik görevi sadece eksik etiketlere yönelik olsun.

## Demo verisi (`demo/`, HAZIR)
`assignment.json` (rubric dahil), `hidden/test_hidden.py`, `students/{ayse,mehmet,zeynep,can,elif}/fib.py`, `live/fib.py`.
Doğrulanmış test sonuçları: Ayşe 5/5, Mehmet 2/5, Zeynep 2/5, Can 4/5, Elif 4/5, canlı 3/5.
Can ile Elif aynı mantıkta (isimler farklı) → tutarlılık karşılaştırması için ideal çift.
**Seed:** `npm run seed` ödevi ve 5 öğrenciyi `paste` olarak ekleyip **gerçek pipeline'ı** çalıştırır (sahte puan yok). Sunumdan önce bir kez çalıştırılır; canlı demoda `live/fib.py` yapıştırılır.

## Güvenlik (15 puan + bonus)
- Sandbox: `--network none --memory 256m --cpus 1 --pids-limit 64 --read-only --tmpfs /work --tmpfs /tmp`, root olmayan kullanıcı, 30 sn timeout.
- Repo URL whitelist, path traversal koruması, girdi boyut limitleri (kod ≤ 50KB, ad ≤ 60 karakter).
- Basit rate limit: IP başına dakikada 10 teslim (in-memory).
- `.env` ve `data/` commit edilmez. Tüm SQL parametreli.
- Giriş yok, bu bilinçli bir demo kararı. README'de "üretimde hoca hesabı ve öğrenci başına token gelir" diye belirtilecek.

## Kodlama kuralları
- Agent başına tek dosya, kısa fonksiyonlar. Takım soru-cevapta mimariyi anlatabilmeli.
- UI dili Türkçe, responsive (bonus puan).
- Her çalışan özellik sonrası commit + deploy.
