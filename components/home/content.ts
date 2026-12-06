export type SampleFilm = {
  title: string; src?: string; poster: string; captions?: string;
  language: string; idea?: string; similarIdea: string;
};

export const film: SampleFilm = {
  title: "Bu köpek aslında üşümüyor",
  src: "/sibirya-kurdu-sesli.mp4",
  poster: "/tanitim/kar-kapagi.webp",
  language: "tr",
  similarIdea: "Sibirya kurtlarının karda neden rahat uyuduğunu anlatan kısa bir video.",
};

export const links = [
  ["Nasıl çalışır?", "#akis"], ["Stüdyo", "#studyo"],
  ["Örnek video", "#ornek"], ["Sık sorulanlar", "#sorular"],
] as const;

export const steps = [
  ["Konu seçilir", "Örnek fikrimiz bir soruyla başlıyor. Bir Sibirya kurdu karda nasıl bu kadar rahat dinlenebilir?"],
  ["Senaryo şekillenir", "“Bu köpek aslında üşümüyor.” Açılışın ardından kamera, karda kıvrılmış köpeğin kalın kürküne yaklaşıyor."],
  ["Sahne canlanır", "Karın sessizliğine anlatıcı sesi eklenir. Ekranın altındaki kısa metin, görüntüyü takip etmeyi kolaylaştırır."],
];

export const questions = [
  ["Aklımda konu yoksa nasıl başlarım?", "Trendlerden konu bul seçeneğini aç. Yönetim paneline giriş yaptıktan sonra kategorileri seçip taramayı kendin başlatabilirsin."],
  ["Yazdığım fikir videoya dönüşüyor mu?", "Bu sayfadaki fikir alanı örnek akışı keşfetmen için. Gerçek üretim, panelde seçtiğin trend konusuyla başlar."],
  ["Stüdyoda neleri deneyebilirim?", "Örnek sahnenin kadrajını değiştir, zaman çizelgesinde gezin ve sahne yazısını açıp kapat. Seçimlerin yalnızca önizlemeye uygulanır."],
  ["Projeme daha sonra nasıl dönerim?", "Giriş yaptıktan sonra Proje üretimi sayfasında kaydettiğin konuyu seçerek kaldığın aşamadan devam edebilirsin."],
];
