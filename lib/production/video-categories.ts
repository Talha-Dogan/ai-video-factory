// Registry of video-category presets that shape the Creative Director (content.ts's `editorial`
// call) and the Storyboard agent (storyboard.ts). Mirrors lib/production/music-genres.ts's pattern:
// the UI and every Zod schema derive from this one list. `brief` is injected into the relevant
// prompts directly, so every category produces a genuinely different narrative/shot convention even
// before it has a dedicated seeded Skill row (`hasDedicatedSkill` is bookkeeping for that, same as
// in music-genres.ts — flip it once a category's row is seeded in scripts/seed-skills.ts).
export const VIDEO_CATEGORIES = [
  {id: "documentary", label: "Documentary / Factual", hasDedicatedSkill: false,
    brief: "Fact-driven narration with a strong hook, cause-and-effect structure and a meaningful payoff reveal."},
  {id: "explainer", label: "Explainer / How It Works", hasDedicatedSkill: false,
    brief: "Break a system or process into clearly labeled steps; always show cause before effect, part before whole."},
  {id: "product-ad", label: "Product Ad", hasDedicatedSkill: true,
    brief: "A single hero product in premium, uncluttered compositions; short feature callouts; a clean logo/end-card close."},
  {id: "brand-identity", label: "Brand / Logo", hasDedicatedSkill: false,
    brief: "Abstract brand language built from a mark, a palette and a motion signature — not literal objects or scenes."},
  {id: "music-visual", label: "Music Visual / Lyric Video", hasDedicatedSkill: true,
    brief: "Visuals and cuts driven by the beat and lyric rather than narration; typography can be the lead performer."},
  {id: "social-ad", label: "Vertical Social Ad", hasDedicatedSkill: false,
    brief: "Hook in the first second, fast short beats, a direct call-to-action close, vertical-first composition."},
  {id: "title-sequence", label: "Title Sequence", hasDedicatedSkill: false,
    brief: "Mood and typography lead over plot; slow, deliberate pacing; on-screen text treated as the hero."},
  {id: "data-story", label: "Data / Infographic Story", hasDedicatedSkill: false,
    brief: "Make numbers and comparisons concrete through scale, position and counting motion, not decoration."},
  {id: "narrative", label: "Original Narrative Short", hasDedicatedSkill: false,
    brief: "An original, non-template story beat with its own cast, setting and arc — never a known franchise or brand."},
] as const;
export type VideoCategoryId = (typeof VIDEO_CATEGORIES)[number]["id"];
export const VIDEO_CATEGORY_IDS = VIDEO_CATEGORIES.map(c => c.id) as [VideoCategoryId, ...VideoCategoryId[]];
export const DEFAULT_VIDEO_CATEGORY: VideoCategoryId = "documentary";
export function categoryBrief(id: VideoCategoryId): string {
  return VIDEO_CATEGORIES.find(c => c.id === id)?.brief ?? "";
}
