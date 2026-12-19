# Ders Asistanı

Programlama ödevlerini **üç agent** ile değerlendiren bir eğitim asistanı (GDG Agentic Hackathon — tema: Eğitim).

- **Grader** her teslimi gizli testlerle çalıştırıp rubric kriterlerine göre kanıtlı puanlar.
- **Analyzer** tüm sınıfı okuyup Grader'ı **tutarlılık** açısından denetler ve hocaya "Sonraki Dersin İlk 10 Dakikası" kartını çıkarır.
- **Coach** yalnızca hoca onayından sonra, hocanın final notunu baz alarak öğrenciye **Socratic** (çözümü vermeyen) kişisel koçluk yapar.

Projeyi sohbet botundan ayıran üç mekanizma: **(1)** agent'ın agent'ı denetlemesi (tutarlılık flag'i), **(2)** human-in-the-loop (AI notu öğrenciye kendisi göndermez; hoca onaylar/düzeltir), **(3)** hocaya somut "İlk 10 Dakika" ders planı.

---

## Mimari Akış

```mermaid
flowchart TD
  UI["Next.js UI<br/>Hoca &amp; Öğrenci Paneli"] -->|"src/lib/api.ts"| API["API Route Handlers<br/>src/app/api/*"]
  API --> PIPE["Pipeline<br/>src/agents/pipeline.ts"]

  PIPE -->|"submission → kuyruk"| GR["Grader<br/>grader.ts"]
  PIPE -->|"grader sonrası (debounce 5s)"| AN["Analyzer<br/>analyzer.ts"]
  PIPE -->|"approve sonrası"| CO["Coach<br/>coach.ts"]

  GR --> RUN["Ortak agent loop<br/>runner.ts"]
  AN --> RUN
  CO --> RUN
  RUN -->|"tool-calling (2 yeniden deneme, backoff)"| LLM["Anthropic Claude<br/>llm.ts"]

  GR -->|"fetch_code / run_tests"| GIT["Güvenli git clone<br/>git.ts"]
  GR --> DOCKER["Docker sandbox<br/>sandbox.ts (ağ kapalı)"]

  API --> DB[("SQLite<br/>data/app.db")]
  RUN -->|"agent_traces"| DB
  API -->|"SSE: /api/traces/stream"| UI
```

**Akış özeti:** UI veriye yalnızca `src/lib/api.ts` üzerinden erişir → API route'ları isteği doğrular, DB'ye yazar ve Pipeline'ı tetikler → Pipeline agent'ları `runner.ts` döngüsünde çalıştırır → her agent tool'ları çağırır (sandbox, git, DB) → her adım `agent_traces`'e yazılır ve `/api/traces/stream` (SSE) ile UI'da canlı akar.

---

## Üç Agent ve Tool'ları

Ortak döngü (`src/agents/runner.ts`): LLM yanıtı → metin varsa `thought` izi · her tool çağrısı → `tool_call` → handler → `tool_result` · `finish` veya tool yoksa → `final`. Tool sonucu LLM'e verilmeden 6KB'a kırpılır; handler hatası LLM'e geri beslenir (agent düzeltebilir); `maxSteps` (agent başına 12) aşılırsa `error`.

### Grader (`grader.ts`) — teslim başına
| Tool | İşlev |
|---|---|
| `fetch_code()` | Repo ise `git clone --depth 1` (whitelist), paste ise `fib.py` yazar; ana dosya içeriğini `submissions.code`'a kaydeder |
| `list_files()` | Çalışma klasörünü listeler |
| `read_file(path)` | Dosyayı satır numaralarıyla okur (klasöre hapsedilmiş, `..` reddedilir) |
| `run_tests()` | Gizli testleri Docker sandbox'ta çalıştırır → `TestResult`, `submissions.test_result`'a yazar |
| `score_criterion(criterion, score, justification, evidence[])` | Tek kriteri puanlar; en az 1 kanıt zorunlu; dosya kanıtında dosya/satır varlığı doğrulanır |
| `finish(summary, error_tags[])` | Tüm kriterler puanlanmadıysa hata; toplam/breakdown/etiketleri yazar, `status='graded'` |

Hata etiketleri (sabit sözlük): `missing_base_case, off_by_one, no_recursion, missing_input_validation, wrong_exception, poor_naming, inefficient, syntax_error`.

### Analyzer (`analyzer.ts`) — ödev başına, her Grader'dan sonra
| Tool | İşlev |
|---|---|
| `get_all_submissions()` | Değerlendirilmiş teslimlerin özeti (ad, test, puan, kriter puanları, etiketler, onay) |
| `compare_scores(tag)` | O etiketi taşıyan teslimlerin kriter bazlı puan tablosu |
| `save_analysis(summary, clusters[], flags[], next_lesson)` | Analizi kaydeder; `İlk 10 Dakika` kartı öğrenci adı içermez |
| `finish()` | Tamamlar |

**Tutarlılık kuralı (kod-tabanlı, `detectConsistencyFlags`):** Aynı hata etiketi **ve** aynı test sonucuna sahip iki teslim arasında toplam **veya** herhangi bir kriter puanı farkı **≥ 10** ise flag çıkar. Flag mesajında öğrenci adları, puanlar ve kontrol edilecek kriter yazar. Daha önce `resolved` işaretlenen flag (aynı tag + aynı teslim seti) yeniden açılmaz.

### Coach (`coach.ts`) — onaydan sonra, teslim başına
| Tool | İşlev |
|---|---|
| `get_submission()` | Final puan, hoca notu, test, kriter puanları, etiketler, kod |
| `get_class_context()` | Son analizdeki kümeler (**ad vermeden** — "bu hatayı yapan tek sen değilsin" bağlamı) |
| `save_feedback(summary, strengths[], why_points_lost[], hints[3], practice_task)` | Geri bildirimi kaydeder; tam 3 kademeli ipucu zorunlu |
| `finish()` | Tamamlar |

**İlkeler:** Çözümü/düzeltilmiş kodu asla doğrudan verme (Socratic). Puan olarak her zaman hocanın `final_score`'unu kullan, `teacher_note`'u dikkate al. Pratik görevi yalnızca öğrencinin eksik etiketlerine yönelik.

---

## API Endpoint'leri

Sözleşmenin tek doğru kaynağı `src/lib/types.ts`'tir. UI veriye yalnızca `src/lib/api.ts` üzerinden erişir.

| Metot | Yol | Açıklama |
|---|---|---|
| POST | `/api/auth/login` | Giriş (rate limit 10/dk); httpOnly JWT cookie kurar |
| POST | `/api/auth/logout` | Çıkış (cookie siler) |
| GET | `/api/auth/me` | Oturumdaki kullanıcı (`null` = giriş yok) |
| GET | `/api/me/submissions` | Giriş yapan öğrencinin kendi teslimleri |
| GET | `/api/assignments` · `/api/assignments/:id` | Ödev(ler) |
| GET | `/api/assignments/:id/submissions` | Teslimler |
| GET | `/api/assignments/:id/analysis` | Sınıf analizi |
| POST | `/api/submissions` | Yeni teslim (doğrulama + rate limit; Grader arka planda) |
| GET | `/api/submissions/:id` | Teslim |
| POST | `/api/submissions/:id/approve` | Onay/düzeltme (Coach arka planda) |
| GET | `/api/submissions/:id/coach` | Koç geri bildirimi (`null` = henüz yok) |
| POST | `/api/flags/:id/resolve` | Tutarlılık uyarısını kapat |
| GET | `/api/traces` · `/api/traces/stream` | Agent izleri (liste / **SSE**) |
| POST | `/api/submissions/:id/retry` | Başarısız teslimi yeniden kuyruğa al |
| POST | `/api/assignments/:id/reanalyze` | Analyzer'ı elle tetikle |
| GET | `/api/health` | DB / Docker / sandbox imajı / LLM yapılandırma durumu (anahtar döndürülmez) |

---

## Güvenlik Önlemleri

### Uygulama önlemleri
- **Sandbox (Docker):** `--network none --memory 256m --cpus 1 --pids-limit 64 --read-only --tmpfs /work --tmpfs /tmp`, root olmayan kullanıcı, 25–30 sn timeout. Öğrenci kodu salt-okunur mount edilir.
- **git clone:** Yalnızca `https://github.com/` whitelist'i; `..`, boşluk ve kimlik bilgisi (`@`) reddedilir; `--depth 1`, 20 sn timeout, 5MB boyut sınırı, `GIT_TERMINAL_PROMPT=0`.
- **Girdi doğrulama (`POST /api/submissions`):** `studentName` ≤ 60 karakter, `code` ≤ 50KB, `repoUrl` **veya** `code`'dan tam olarak biri; tüm hatalar Türkçe `{ error }`.
- **Rate limit:** IP başına dakikada 10 teslim (in-memory, kayan pencere).
- **Path traversal koruması:** `read_file` ve kanıt doğrulaması çalışma klasörüne hapsedilmiştir.
- **SQL:** Tüm sorgular parametreli (better-sqlite3 prepared statements).
- **LLM dayanıklılığı:** 429/529/5xx hatalarında SDK'nın üstel geri çekilmesiyle en fazla 2 yeniden deneme; `max_tokens` 1024 ile yanıt başına bütçe sınırı; kalıcı hatada trace'e anlaşılır Türkçe mesaj.

### Sunucu önlemleri
- **UFW firewall:** Yalnızca 22 (SSH) ve 80 (HTTP) portları açık; diğer tüm gelen trafik kapalı (`deploy/setup-vm.sh`).
- **fail2ban:** SSH brute-force denemelerine karşı otomatik IP engelleme.
- **SQLite dosyası repo dışında:** `data/app.db` versiyonlanmaz; `.gitignore` içinde `data/` ve `*.db` hariç tutulur.
- **Sırlar yalnızca `.env`'de:** `.env` commit edilmez; LLM anahtarı hiçbir yanıtta (`/api/health` dahil) döndürülmez. Git geçmişi tarandı — sızıntı yok.

### Kimlik doğrulama (rol tabanlı giriş)
- **Oturum:** `jose` ile imzalı JWT (HS256), **httpOnly** cookie içinde; `SameSite=Lax`, 8 saat ömür. İmza anahtarı `SESSION_SECRET` ortam değişkeninden okunur (en az 16 karakter).
- **Şifreler:** `bcryptjs` ile hash'lenir; düz şifre hiçbir yerde saklanmaz. Hatalı girişte kullanıcı adı/şifre ayrımı yapılmaz (kullanıcı sızdırma önlenir); giriş uç noktası IP başına dakikada 10 denemeyle sınırlıdır.
- **Yetki:** Hoca uç noktaları (teslim listesi, analiz, onay, retry, reanalyze, flag/resolve, trace'ler) yalnızca `teacher` rolüne açıktır; öğrenci yalnızca **kendi** teslimini ve koç geri bildirimini görür (`student_name` eşleşmesi), aksi halde 403. Giriş yoksa 401.
- **Sayfa koruması:** `src/middleware.ts` (Edge, DB'siz) `/teacher`'ı hoca olmayanlara, `/student`'ı giriş yapmayanlara kapatır ve `/login`'e yönlendirir (hoca öğrenci paneline girebilir).
- **`secure=false` (bilinçli):** Sunucu HTTP üzerinden yayınlandığı için oturum cookie'si `Secure` bayrağı olmadan gönderilir. **Üretimde** HTTPS arkasında bu bayrak `true` yapılmalıdır (`src/lib/auth.ts`).
- **HTTP ile yayın:** Hackathon rehberinde HTTP yeterli belirtildiği için TLS kurulmadı. Üretimde nginx üzerinde HTTPS (Let's Encrypt) eklenir.

---

## Kurulum

### Geliştirme (local)
```bash
npm install
cp .env.example .env        # ANTHROPIC_API_KEY + SESSION_SECRET değerlerini doldurun
npm run test:llm            # LLM bağlantısını doğrula (tool-calling)
npm run seed:users          # demo giriş hesaplarını ekle (sadece users tablosu)
npm run dev                 # http://localhost:3000
```
`SESSION_SECRET` için rastgele uzun bir değer kullanın: `openssl rand -hex 32`.
UI geliştirmesi için `.env.local` içine `NEXT_PUBLIC_USE_MOCK=1` yazılabilir (mock veri). **Sunucuda bu değişken tanımlanmaz.**

### Sunucu (Ubuntu VM)
```bash
sudo bash deploy/setup-vm.sh                   # Node 24, Docker, nginx, pm2, ufw
docker build -t grader-python ./sandbox        # sandbox imajı
cp .env.example .env && nano .env              # ANTHROPIC_API_KEY + SESSION_SECRET
npm ci && npm run build
npm run seed                                   # demo ödev + 5 öğrenci (gerçek pipeline)
npm run seed:users                             # demo giriş hesapları (sadece users tablosu)
pm2 start npm --name app -- start && pm2 save
```
Seed tekrar çalıştırılabilir; `npm run seed -- --reset` DB'yi temizleyip baştan kurar. `npm run seed:users` yalnızca `users` tablosuna dokunur ve tekrar çalıştırılabilir (diğer verilere ve LLM'e dokunmaz). Sağlık için `GET /api/health`.

### Test hesapları
`npm run seed:users` aşağıdaki demo hesaplarını oluşturur. Öğrenci hesaplarındaki `student_name`, `npm run seed` ile eklenen teslimlerin öğrenci adlarıyla birebir eşleşir; böylece her öğrenci yalnızca kendi teslimini görür.

| Rol | Kullanıcı adı | Şifre |
|---|---|---|
| Hoca | `hoca` | `hoca123` |
| Öğrenci (Ayşe) | `ayse` | `ogrenci123` |
| Öğrenci (Mehmet) | `mehmet` | `ogrenci123` |
| Öğrenci (Zeynep) | `zeynep` | `ogrenci123` |
| Öğrenci (Can) | `can` | `ogrenci123` |
| Öğrenci (Elif) | `elif` | `ogrenci123` |

> Bunlar yalnızca demo parolalarıdır; üretimde değiştirilmelidir.

**Kayıt (`/register`):** Yalnızca **öğrenci** hesabı oluşturulabilir — rol her zaman sunucuda `student` atanır, istekteki rol yok sayılır. Kurallar:
- **Ad Soyad** (2–60 karakter) `student_name` olarak kaydedilir ve hocanın teslimlerde kullandığı adla **birebir** aynı olmalıdır; aynı ad zaten kayıtlıysa `409 "Bu öğrenci adı zaten kayıtlı."`
- **Kullanıcı adı** 3–30 karakter, yalnızca harf/rakam/`.`/`_`; alınmışsa `409`.
- **Şifre** en az 6 karakter (bcrypt ile hash'lenir).
- IP başına dakikada 5 kayıt; tüm hatalar Türkçe `{ error }`. Başarılı kayıt doğrudan oturum açar (`/student`).

---

## Kullanılan Açık Kaynak Kütüphaneler

| Kütüphane | Kullanım |
|---|---|
| **Next.js 14** (App Router) + **React 18** | UI ve API aynı uygulamada |
| **TypeScript** | Tip güvenliği; `types.ts` sözleşmesi |
| **Tailwind CSS** | Arayüz stilleri |
| **better-sqlite3** | Senkron SQLite erişimi (`data/app.db`) |
| **tsx** | `seed.ts` ve `test:llm` script'lerini çalıştırma |
| **pytest** (sandbox imajında) | Gizli testlerin çalıştırılması |
| **Docker** | İzole, ağsız kod çalıştırma ortamı |
| **pm2** + **nginx** | Sunucuda süreç yönetimi ve ters proxy |

LLM sağlayıcısı: **Anthropic Claude** (resmi `@anthropic-ai/sdk`, Messages API), `src/lib/llm.ts` içinde sağlayıcı-bağımsız adapter.

---

## Takım

<!-- TODO -->

## Demo

<!-- TODO -->

## Ekran Görüntüleri

<!-- TODO -->
