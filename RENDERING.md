# Proje üretimi
Trend Keşfi'nde seçilen projeyi **Projeyi aç** bağlantısından açın. Önceden seçilen projeler de /dashboard/production sayfasındadır.

1. Kayıtlı trend verisi, mevcutsa Brave ve akademik arama sonuçları araştırma aşamasına gider. Modelin konuya ilişkin iddiaları, kaynak bağlantıları, konsept, İngilizce anlatım ve kurgu planı veritabanına yazılır. Sağlayıcı hataları proje geçmişinde görünür.
2. Anlatımı düzenleyip onaylayın. Değişiklik yeni senaryo sürümüdür. ElevenLabs için API Ayarları bölümünde geçerli anahtar, ses kimliği ve zamanlama destekli model gerekir. API gerçek bir MP3 ve karakter zamanlaması döndürdüğünde kelime ve altyazı kayıtları oluşturulur.
3. 30 fps zaman çizelgesinde sahnelerin bitiş karelerini ve altyazı metinlerini düzenleyin. Tek sahnenin nesnelerini yeniden üretmek diğer sahneleri etkilemez. Şablon eğitsel geometrik diyagram kullanır.
4. MP4 üretimi BullMQ ve Redis üzerinden ayrı worker'a gider. Paneli-Baslat.cmd hem web uygulamasını hem worker'ı çalıştırır. Ayrı süreçlerle geliştirme için npm run dev ve npm run worker kullanılır.
5. Render için aynı sürümde remotion, @remotion/player, @remotion/renderer ve @remotion/bundler (4.x), three ve esbuild kurulu olmalıdır. Remotion'un kullandığı tarayıcı ve kodlayıcı ilk dışa aktarımda indirilebilir. Ticari dağıtım öncesi Remotion lisans koşullarını değerlendirin.
6. Kalite kontrolü dosyanın ses/görüntü izlerini, 1080 × 1920 ölçülerini ve süreyi kontrol eder. Kalite ajanı kaydedilen planı ve altyazıları inceler. Başarısız bir dışa aktarım proje ekranından yeniden başlatılabilir. Geçmiş MP4'ler ayrı kayıtlar olarak kalır.

Yerel medya .production-media altında tutulur. Dosyalara oturum ve proje sahibi kontrolü yapan medya rotası üzerinden erişilir. Dağıtık kurulumda worker ve web sunucusu aynı kalıcı diski paylaşmalıdır. OpenRouter maliyetleri sağlayıcı bildirdiğinde kaydedilir; ElevenLabs için karakter sayısı tutulur. Panelde görülen tutar tüm üretim giderlerinin faturası değildir.

Yerel doğrulama komutları:

- `npm test` model yanıtı, MP3 süresi, kelime hizalama, sahne zamanlaması, deterministik kamera ve render girdi kontrollerini çalıştırır.
- `npm run test:render` bir saniyelik 3D sahneyi test tonuyla gerçek MP4 olarak kodlar, dosyanın ses/görüntü izlerini, süresini ve çözünürlüğünü kontrol eder. Üretim veritabanına yazmaz.
- `npx tsc --noEmit`, `npx eslint .` ve `npm run build` uygulama denetimleridir.

Worker başlatılmadan sıraya eklenen işler PostgreSQL'de saklanır. Worker her beş saniyede bekleyen işleri benzersiz render kimliğiyle Redis'e aktarır. Başarısız işin hata mesajı ve önceki denemeler proje geçmişinde kalır. Yeni iş, başlatıldığı andaki sahnelerin ve altyazıların bir kopyasını kullanır.

