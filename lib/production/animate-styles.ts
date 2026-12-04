import type {VideoCategoryId} from "./video-categories";

// Styles really vendored (vendor/animate/styles/<id>, kit.js + STYLE.md present) vs. styles that are
// genuinely original to this project (three-d, photoreal-3d: not from upstream cth9191/animate — see
// vendor/animate/VERSION.md). The UI must only ever offer `available`.
export const ANIMATE_STYLES = [
  {id: "cut-paper", label: "Cut Paper", available: true},
  {id: "math", label: "Math", available: true},
  {id: "three-d", label: "3D", available: true},
  {id: "isometric", label: "Isometric", available: true},
  {id: "crosshatch", label: "Crosshatch", available: true},
  {id: "riso", label: "Riso Print", available: true},
  {id: "sketchbook", label: "Sketchbook", available: true},
  {id: "pixel", label: "Pixel", available: true},
] as const;
export type AnimateStyleId = (typeof ANIMATE_STYLES)[number]["id"];
// Single source of truth for which style ids are real: both the style picker (ANIMATE_STYLES above)
// and every Zod schema that validates a style id (lib/production/animate-snapshot.ts) derive from
// this tuple, so vendoring a new style and flipping its `available` flag is the only change needed.
export const AVAILABLE_ANIMATE_STYLE_IDS = ANIMATE_STYLES.filter(s => s.available).map(s => s.id) as [AnimateStyleId, ...AnimateStyleId[]];
export const AVAILABLE_ANIMATE_STYLES = AVAILABLE_ANIMATE_STYLE_IDS as AnimateStyleId[];
// Keyword heuristic over the topic text, checked in order (first match wins) — a real LLM call
// per scan would cost tokens for a decision this cheap to approximate well. "automaticStyle" always
// leaves the user able to override it from the style picker, so a wrong guess here is low-stakes.
const STYLE_KEYWORDS: {style: AnimateStyleId; pattern: RegExp}[] = [
  {style: "math", pattern: /\b(math|equation|geometry|formula|physics|probability|calculus|algebra|theorem|proof)\b/i},
  {style: "three-d", pattern: /\b(engine|engineering|machine|mechanism|rocket|satellite|planet|orbit|anatomy|organ|muscle|skeleton|molecule|atom|cell|dna|spacecraft|turbine|robot)\b/i},
  {style: "isometric", pattern: /\b(factory|workshop|warehouse|building|architecture|city|assembly|pipeline|workflow|office|room|desk|construction|infrastructure)\b/i},
  {style: "pixel", pattern: /\b(game|gaming|arcade|8-?bit|16-?bit|retro game|video game|console)\b/i},
  {style: "riso", pattern: /\b(zine|poster|print design|screen ?print|graphic design)\b/i},
  {style: "crosshatch", pattern: /\b(ink|engraving|etching|woodcut|manuscript|comic)\b/i},
  {style: "sketchbook", pattern: /\b(sketch|doodle|notebook|journal|diary)\b/i},
];
// Fallback when no topic keyword matches: a category's natural style pairing, not an override of an
// explicit topic match — keeps the existing keyword heuristic's behavior exactly for every call site
// that doesn't pass a category.
const CATEGORY_DEFAULT_STYLE: Partial<Record<VideoCategoryId, AnimateStyleId>> = {
  "product-ad": "three-d",
  "brand-identity": "riso",
  "music-visual": "crosshatch",
  "title-sequence": "riso",
  "data-story": "isometric",
  narrative: "cut-paper",
  explainer: "isometric",
  "social-ad": "pixel",
};
export function pickAutomaticStyle(topic: string, category?: VideoCategoryId): AnimateStyleId {
  const keyword = STYLE_KEYWORDS.find(({pattern}) => pattern.test(topic))?.style;
  return keyword ?? (category && CATEGORY_DEFAULT_STYLE[category]) ?? "cut-paper";
}
