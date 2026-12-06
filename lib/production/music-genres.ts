// Registry of procedural-music genre presets for the Animate engine's AUDIO_PLANNING agent call
// (lib/production/animate-score.ts). Mirrors lib/production/animate-styles.ts's pattern: the UI and
// every Zod schema derive from this one list, so adding a genre never requires touching other files.
// All declared ids are valid input (unlike a visual style with no kit.js, a genre with no dedicated
// Skill row yet still gets a working, just less specific, score via AUDIO_PLANNING's base guidance).
// `hasDedicatedSkill` is bookkeeping for which genres have genre-specific seeded guidance
// (scripts/seed-skills.ts) beyond that shared baseline — flip it once a genre's row is seeded.
export const MUSIC_GENRES = [
  {id: "cinematic-ambient", label: "Cinematic Ambient", hasDedicatedSkill: true},
  {id: "corporate", label: "Corporate / Upbeat", hasDedicatedSkill: true},
  {id: "lofi", label: "Lo-fi", hasDedicatedSkill: false},
  {id: "synthwave", label: "Synthwave", hasDedicatedSkill: true},
  {id: "minimal-piano", label: "Minimal Piano", hasDedicatedSkill: false},
  {id: "suspense", label: "Suspense", hasDedicatedSkill: false},
] as const;
export type MusicGenreId = (typeof MUSIC_GENRES)[number]["id"];
export const MUSIC_GENRE_IDS = MUSIC_GENRES.map(g => g.id) as [MusicGenreId, ...MusicGenreId[]];
export const DEFAULT_MUSIC_GENRE: MusicGenreId = "cinematic-ambient";
