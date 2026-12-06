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

## Production: Netlify + Neon + GitHub Actions + Cloudflare R2

Production mimarisi, Next.js panelini Netlify'da; PostgreSQL'i Neon'da; Remotion
render işlerini GitHub Actions'da; MP3/MP4 dosyalarını Cloudflare R2'de çalıştırır.
Bu kurulum sürekli çalışan ücretli worker veya Redis gerektirmez.

1. Cloudflare R2'de private bir bucket ve Object Read & Write yetkili API token oluşturun.
2. Neon'da ücretsiz bir PostgreSQL projesi oluşturup pooled connection string'i kopyalayın.
3. GitHub repository Actions secrets ekranına `DATABASE_URL`, `SECRETS_ENCRYPTION_KEY`
   ve aşağıdaki R2 değerlerini ekleyin.
4. Netlify'da repository'yi içe aktarın. `netlify.toml` build ve migration ayarlarını otomatik uygular.
5. Netlify Production environment'a aşağıdaki değişkenleri ekleyin:

```text
DATABASE_URL=<Neon pooled connection URL>
SESSION_SECRET=<64 karakter hex>
SECRETS_ENCRYPTION_KEY=<worker ile aynı 64 karakter hex>
DAILY_BUDGET_USD=20
R2_ACCOUNT_ID=<Cloudflare account id>
R2_ACCESS_KEY_ID=<R2 access key>
R2_SECRET_ACCESS_KEY=<R2 secret>
R2_BUCKET=<bucket adı>
R2_PREFIX=production-media
```

6. Netlify production deploy'unu tetikleyin. İlk açılışta `/setup` ile yönetici
   hesabını oluşturun ve paneldeki API Ayarları ekranından sağlayıcı anahtarlarını girin.

Video render işleri PostgreSQL'de kalıcı olarak sıraya alınır. `.github/workflows/render-videos.yml`
en geç beş dakika içinde kuyruğu alır; Actions ekranından manuel de başlatılabilir.

Yerel geliştirmede R2 değişkenleri boş bırakılırsa medya dosyaları eskisi gibi
`.production-media` altında saklanır.
