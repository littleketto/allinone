# All-in-One

Zaman içinde farklı kişisel araçların eklenebileceği modüler web platformu.

## Aktif Modüller

### 1. İTÜ Ön Şart Diyagramı (`/itu-prereq`)
* İTÜ Öğrenci Bilgi Sistemi (`obs.itu.edu.tr`) üzerinden güncel müfredatları, seçmeli ders havuzlarını ve ön şart kurallarını canlı olarak çeker ve PostgreSQL veritabanına kaydeder.
* **Pilot Bölüm:** İTÜ-KKTC Bilgisayar Mühendisliği (%100 İngilizce) — *2021–2026* ve *2026 sonrası* müfredat dönemleri arasında tek tıkla geçiş.
* **Özellikler:**
  * 1–8. yarıyıl sütunlu etkileşimli React Flow diyagramı
  * `VE` (düz çizgi) / `VEYA` (kesikli çizgi) görsel ayrımı
  * Derse tıklandığında üst ön şart zinciri (turuncu) ve açtığı dersler (yeşil) vurgusu + Odak Modu
  * Tıklanabilir **Seçmeli Havuz** kartları ve havuz içi arama/ön şart listeleme
  * Masaüstü ve mobil uyumlu arayüz + Karanlık/Aydınlık tema

## Teknoloji Yığını
* **Next.js (App Router) + TypeScript**
* **Tailwind CSS + Lucide Icons**
* **React Flow (`@xyflow/react`)**
* **PostgreSQL 16 (Docker Compose) + Drizzle ORM**
* **Cheerio** (İTÜ ÖBS HTML parser) + **Vitest**

## Kurulum

```bash
# 1. Ortam değişkenlerini kopyala
cp .env.example .env

# 2. PostgreSQL konteynerini başlat
docker compose up -d

# 3. Bağımlılıkları kur
npm install

# 4. Veritabanı şemasını uygula
npm run db:push

# 5. (Opsiyonel) İTÜ ÖBS verilerini terminalden çek
npx tsx scripts/sync-pilot.ts

# 6. Geliştirme sunucusunu başlat
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açabilirsin.
