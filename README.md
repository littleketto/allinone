# All-in-One

Zaman içinde farklı kişisel araçların eklenebileceği modüler web platformu.

## Aktif Modüller

### 1. İTÜ Ön Şart Diyagramı (`/itu-prereq`)
* İTÜ Öğrenci Bilgi Sistemi (`obs.itu.edu.tr`) üzerinden **tüm fakültelerdeki tüm lisans/ön-lisans/UOLP programlarının tüm müfredat yıllarını** (455 müfredat planı), seçmeli ders havuzlarını ve 126 branşa ait 5.800+ ders ön şartını PostgreSQL veritabanına kaydeder.
* **Özellikler:**
  * Fakülte → Bölüm/Program → Müfredat Yılı 3 aşamalı seçici
  * 1–8. yarıyıl sütunlu etkileşimli React Flow diyagramı
  * `VE` (düz çizgi) / `VEYA` (kesikli çizgi) görsel ayrımı
  * Derse tıklandığında üst ön şart zinciri (turuncu) ve açtığı dersler (yeşil) vurgusu + Odak Modu
  * Tıklanabilir **Seçmeli Havuz** kartları (anlık önbellekleme + havuz içi arama/ön şart listeleme)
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

# 5. Tüm İTÜ programlarını, müfredat yıllarını ve ön şartlarını çek (~30 sn)
npm run sync:all

# 6. Geliştirme sunucusunu başlat
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açabilirsin.
