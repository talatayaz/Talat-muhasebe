# Cüzdan

CAD para birimi kullanan kişisel muhasebe PWA uygulaması.

## Özellikler

- Günlük gelir ve gider kaydı
- Uber, Lyft, Amazon Flex ve özel kategori desteği
- Aylık ve yıllık özetler
- Birikim hedefleri
- İşlem arama ve filtreleme
- CSV dışa aktarma
- Tarayıcıda yerel veri saklama
- Mobil uyumlu PWA görünümü
- Araç kilometresi ve iş kilometresi takibi
- Uber, Lyft ve Amazon Flex çalışma oturumları
- Platform bazlı kazanç ve saatlik verimlilik
- Makbuz görseli ekleme
- Vergi rezervi oranı
- Aylık kategori bütçeleri
- Abonelik ve sabit giderler
- Nakit akışı tahmini
- Kilometre, oturum ve makbuz bilgili CSV dışa aktarma
- JSON yedekleme ve geri yükleme
- 4 haneli uygulama kilidi
- Gelir ve gider kategori bazlı raporlar
- Yıllık gelir/gider değişimi ve tasarruf oranı
- İşlemde kategori filtreleme
- Kategori payı ve en büyük kalem analizi
- Kategori bazlı CSV dışa aktarma
- Altın, gümüş ve TRY/USD/EUR/GBP portföy takibi
- Alış/satış işlemleri, ortalama alış/satış fiyatları ve açık/gerçekleşen kazanç
- CAD/TRY ve metal referans fiyatlarını otomatik yenileme, elle fiyat girme yedeği

## Çalıştırma

```bash
cd accounting-app
python3 -m http.server 4173
```

Tarayıcıdan `http://127.0.0.1:4173` adresini açın.

## Kalıcı ve ücretsiz yayınlama

Uygulamayı GitHub Pages üzerinde ücretsiz yayımlamak için depo ayarlarında **Pages → Build and deployment → Source → Deploy from a branch** seçin; branch olarak `main`, klasör olarak `/ (root)` belirleyip kaydedin.

Yayın adresi: `https://talatayaz.github.io/Talat-muhasebe/`

Uygulama kaynak kodu herkese açık depoda bulunur. Muhasebe kayıtları ise uygulama tarafından sunucuya gönderilmez; yalnızca o tarayıcının yerel depolamasında tutulur. Başka cihazlara otomatik eşitlenmez. Tarayıcı verileri silinirse kayıtlar kaybolabileceğinden düzenli yedek alın.
