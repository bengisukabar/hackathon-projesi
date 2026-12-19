# Ders Asistanı

GDG on Campus Yaşar Hackathon (Eğitim teması) kapsamında geliştirilen multi-agent ödev değerlendirme ve koçluk uygulaması.

## Canlı Erişim
- Uygulama URL: http://group1.gdgoncampusyu.com

## Demo / Test Hesapları
- Hoca: hoca / hoca123 (tüm öğrencileri görür, /teacher paneline erişir, onay verir)
- Öğrenci: can / ogrenci123 (yalnızca kendi notlarını/teslimlerini görür, /teacher erişimi engellenir)

## Mimari Akış
UI (Next.js 14 App Router) -> Agent Katmanı (Grader / Analyzer / Coach) -> Tools & DB (Docker Sandbox, SQLite, Anthropic SDK)

## Öne Çıkan Bileşenler
- Grader Agent: Teslim edilen kodu VM üzerindeki izole Docker sandbox içinde test eder ve kanıt üretir.
- Analyzer Agent: Sınıf geneli özetleri ve tekrarlanan hata kümelerini çıkarır.
- Coach Agent: Hoca onayından sonra öğrenciye kişiselleştirilmiş geri bildirim sağlar.
- Rol Bazlı Erişim: auth branch'i ile oturum/rol ayrımı ve 401 / 403 kontrolleri.

## Teknoloji Yığını & Açık Kaynak Beyanı
- Next.js 14 (App Router), TypeScript, Tailwind CSS, SQLite (better-sqlite3), Anthropic SDK (claude-haiku-5-5).
- Geliştirme sürecinde Claude Code ve açık kaynak kütüphaneler kullanılmıştır.

## Güvenlik ve Kurallar
- API anahtarları, token'lar ve sunucu bilgileri .env içinde tutulur; repoya commit edilmez.
- Repo teslim anında public olmalıdır.
