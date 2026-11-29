export const categories: Record<string, string> = {
  science: "Bilim", biology: "Anatomi ve biyoloji", history: "Tarih",
  "ancient technology": "Antik teknoloji", engineering: "Mühendislik", animals: "Hayvanlar",
  technology: "Teknoloji", space: "Uzay", nature: "Doğa", "unusual facts": "İlginç bilgiler",
  "how things work": "Nasıl çalışır?",
};

export type Source = {
  platform: "YOUTUBE" | "WEB_SEARCH";
  title: string; url: string; category: string; description: string;
  publisher: string; published: string | null;
  views: number | null; likes: number | null; comments: number | null;
  videoCategory: string | null;
};

export async function request(url: URL | string, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
