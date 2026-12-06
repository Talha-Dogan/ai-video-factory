export const studioHome = "/dashboard/overview";

export const creationModes = [
  { id: "text", label: "Metinden Video", href: studioHome + "#video-prompt" },
  { id: "image", label: "Görselden Video", href: studioHome + "?mode=image#video-prompt" },
  { id: "template", label: "Şablondan Video", href: studioHome + "#studio-templates" },
] as const;

export const examplePrompts = [
  { label: "Sibirya kurdunun kış sırrı", text: "Sibirya kurtlarının karın üzerinde nasıl sıcak kaldığını açıkla. İlk sahnede karla kaplı patileri göster, çift katmanlı kürkü sade bir animasyonla anlat." },
  { label: "30 saniyelik mini belgesel", text: "Ay tutulmasının nasıl oluştuğunu 30 saniyede anlat. Dünya'nın gölgesini üç boyutlu, sade bir diyagramla göster ve Ay'ın neden kızardığını açıkla." },
  { label: "Ürün tanıtımı", text: "Ahşap, açısı ayarlanabilir bir misvak tutucuyu yakın planlarla tanıt. Kartuş değişimini göster ve kullanım kolaylığını kısa bir kapanışla anlat." },
  { label: "Bir Reels fikri", text: "İnsanların motosiklet sürmeyi neden sevdiğini açıklayan dikey bir video hazırla. Açık hava, denge ve odaklanma hissini görsel örneklerle anlat." },
];

export const sampleCreditBalance = 30;
export const sampleVideoCost = 5;
