# All-in-One — Eklenecekler Listesi (Roadmap)

Bu dosya, ileride projeye eklenmesi planlanan özellik ve modül fikirlerini takip etmek için oluşturulmuştur.

---

## İTÜ Ön Şart Diyagramı (Planlanan Geliştirmeler)

- [ ] **Okulu Minimum Kaç Dönemde Bitirebileceği Hesabı (Kritik Yol / Zincir Hesabı):**
  - Kullanıcının tiklediği (tamamladığı) dersleri dışarıda bırakarak, kalan dersler arasındaki en uzun ön şart zincirini (DAG kritik yol / topolojik derinlik) hesaplama.
  - `VE` ve `VEYA` kurallarını dikkate alarak teorik **minimum kalan dönem sayısını** ve her döneme denk gelen kritik ders zincirini gösterme.
  - **İTÜ Ortalamaya Bağlı Dönemlik Maksimum Kredi Sınırı:** Kullanıcının GNO'suna (ortalama dilimine) göre o dönem alabileceği maksimum kredi limitini de hesaba katarak gerçekçi dönem planı/bitirme süresi çıkarma (ve dönemlik Güz/Bahar açılma kısıtlarını dikkate alma).

- [ ] **ÇAP (Çift Anadal) Modu — 2 Programı Aynı Anda Gösterme:**
  - Kullanıcının ana dal + ÇAP yaptığı ikinci programı yan yana veya birleşik tek bir diyagram üzerinde görebilmesi.
  - Ortak / sayılan derslerin tekilleştirilmesi ve tiklenen derslerin her iki programa da otomatik yansıması.

- [ ] **Kişisel İlerleme & Senkronizasyon:**
  - Tamamlanan derslerin `localStorage` yerine kullanıcı hesabı (Auth) ile PostgreSQL'de saklanması (çoklu cihaz senkronizasyonu).
  - Otomatik kilit durumu: Tamamlanan derslere göre şu an alınabilir / kilitli derslerin işaretlenmesi.
  - *"Bu dersten kalırsam ne olur?"* etki analizi.

---

## Yeni Modül Fikirleri (Platform)

- [ ] Ders Programı Oluşturucu (İTÜ ÖBS ders programı verileriyle çakışmasız planlama)
- [ ] Not & GNO / Dönem Ortalaması Hesaplayıcı
- [ ] Kişisel Notlar / Takvim / Görev Takibi
