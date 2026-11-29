import type { Source } from "./sources";
export const weights = { momentum: 30, engagement: 20, relevance: 20, competition: 15, visual: 10, confidence: 5 };
export const labels = { momentum: "İvme", engagement: "Etkileşim", relevance: "Niş uyumu", competition: "Düşük rekabet", visual: "Görsellik", confidence: "Olgusal güven" };
export function rank(source: Source, velocity: number | null, ratings: { relevance: number; competition: number; visual: number; confidence: number }, now: number) {
  const hours = source.published ? (now - Date.parse(source.published)) / 3600000 : NaN;
  const pace = velocity ?? (source.views !== null && hours > 0 ? source.views / Math.max(1, hours) : null);
  const values = {
    momentum: pace === null ? null : Math.min(100, Math.log10(1 + Math.max(0, pace)) * 25),
    engagement: source.views && (source.likes !== null || source.comments !== null)
      ? Math.min(100, 1000 * ((source.likes ?? 0) + (source.comments ?? 0)) / source.views) : null,
    relevance: ratings.relevance, competition: 100 - ratings.competition, visual: ratings.visual, confidence: ratings.confidence,
  };
  const score = (Object.keys(weights) as (keyof typeof weights)[]).reduce((n, k) => n + (values[k] ?? 0) * weights[k] / 100, 0);
  return { values, score };
}
