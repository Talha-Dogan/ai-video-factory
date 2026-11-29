# AI Video Factory

Trend keşfinden MP4 çıktısına kadar otonom video üretim platformu. OpenRouter AI zekâ
katmanı, ElevenLabs seslendirme ve kendi Three.js/Remotion render motorumuzla çalışır —
hiçbir dış video üretim servisi (Sora, Runway, Veo vb.) kullanılmaz.

Tam mimari karar listesi için projenin orijinal spesifikasyonuna bakın; bu README sadece
yerel geliştirme ortamını ayağa kaldırmak içindir.

## Durum

Trend keşfi ve proje seçimi panelde kullanılabilir. Seçilen projenin araştırma, İngilizce senaryo onayı, ElevenLabs, sahne düzenleme, Remotion önizleme ve MP4 dışa aktarımı için **Proje üretimi** sayfasını açın. Kurulum, doğrulama ve yerel medya saklama ayrıntıları [RENDERING.md](RENDERING.md) dosyasındadır. Tam uçtan uca doğrulama gerçek sağlayıcı hesabı, kurulu render paketleri ve çalışan worker gerektirir.

## Gereksinimler

- Node.js 24+
- Docker Desktop (yerel PostgreSQL ve Redis için)

## Kurulum

```powershell
npm install
docker compose up -d
npx prisma migrate dev
npm run dev
```

Tarayıcıda [http://localhost:3000](http://localhost:3000) açın. Veritabanında hiç
kullanıcı yoksa `/setup` sayfasına yönlendirilir; ilk (ve tek) yönetici hesabı orada
oluşturulur. Ardından `/login` üzerinden giriş yapılır.

`.env.example` dosyasını `.env` olarak kopyalayıp `SESSION_SECRET` ve
`SECRETS_ENCRYPTION_KEY` değerlerini üretin:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Sağlayıcı API anahtarları (OpenRouter, ElevenLabs, YouTube, Brave Search) ortam
değişkeni olarak değil, uygulama içindeki **API Ayarları** sayfasından girilir; veritabanında
AES-256-GCM ile şifrelenmiş olarak saklanır ve arayüzde maskelenmiş gösterilir.

## Kullanılabilir komutlar

| Komut                  | Açıklama                                               |
| ----------------------- | ------------------------------------------------------- |
| `npm run dev`           | Next.js geliştirme sunucusu                             |
| `npm run build`         | Üretim derlemesi                                        |
| `npm run lint`          | ESLint                                                   |
| `npm run worker`        | BullMQ pipeline worker'ı (ayrı process, henüz işlemci yok) |
| `npm run db:migrate`    | Prisma migration oluştur/uygula                         |
| `npm run db:studio`     | Prisma Studio (veritabanı arayüzü)                      |

## Mimari notları

- **Next.js 16** kullanılıyor; `cacheComponents` (Cache Components / PPR) kapalı
  tutuldu çünkü bu panel tamamen kimlik doğrulamalı ve dinamiktir — klasik
  request-time rendering daha az sürpriz içeriyor. `middleware.ts` yerine Next 16'nın
  yeniden adlandırdığı `proxy.ts` kullanılıyor.
- **Prisma 7** (stabil) bilinçli olarak seçildi; `latest` dist-tag şu anda bir 8.x
  release candidate'e işaret ediyor.
- Kimlik doğrulama kütüphanesiz, imzalı HMAC çerez + bcrypt ile elle yazıldı (tek
  yönetici kullanıcılı bir araç için NextAuth gibi bir bağımlılık gerekmiyordu).
- `lib/db.ts`, `lib/redis.ts`, `lib/queue/pipeline.ts` altyapı singleton'larıdır;
  `workers/pipeline-worker.ts` ayrı bir process olarak çalışır ve gelecek
  milestone'larda her pipeline aşaması için gerçek işlemciler buraya eklenecektir.
