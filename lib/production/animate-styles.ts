// Styles really vendored (vendor/animate/styles/<id>) and verified end-to-end vs. styles that exist
// upstream (cth9191/animate @ 7e5eb56) but aren't wired in yet. The UI must only ever offer `available`.
export const ANIMATE_STYLES = [
  {id: "cut-paper", label: "Cut Paper", available: true},
  {id: "math", label: "Math", available: true},
  {id: "three-d", label: "3D", available: true},
  {id: "isometric", label: "Isometric", available: true},
  {id: "crosshatch", label: "Crosshatch", available: false},
  {id: "riso", label: "Riso Print", available: false},
  {id: "sketchbook", label: "Sketchbook", available: false},
  {id: "pixel", label: "Pixel", available: false},
] as const;
export type AnimateStyleId = (typeof ANIMATE_STYLES)[number]["id"];
export const AVAILABLE_ANIMATE_STYLES = ANIMATE_STYLES.filter(s => s.available).map(s => s.id) as AnimateStyleId[];
// Keyword heuristic over the topic text, checked in order (first match wins) — a real LLM call
// per scan would cost tokens for a decision this cheap to approximate well. "automaticStyle" always
// leaves the user able to override it from the style picker, so a wrong guess here is low-stakes.
const STYLE_KEYWORDS: {style: AnimateStyleId; pattern: RegExp}[] = [
  {style: "math", pattern: /\b(math|equation|geometry|formula|physics|probability|calculus|algebra|theorem|proof)\b/i},
  {style: "three-d", pattern: /\b(engine|engineering|machine|mechanism|rocket|satellite|planet|orbit|anatomy|organ|muscle|skeleton|molecule|atom|cell|dna|spacecraft|turbine|robot)\b/i},
  {style: "isometric", pattern: /\b(factory|workshop|warehouse|building|architecture|city|assembly|pipeline|workflow|office|room|desk|construction|infrastructure)\b/i},
];
export function pickAutomaticStyle(topic: string): AnimateStyleId {
  return STYLE_KEYWORDS.find(({pattern}) => pattern.test(topic))?.style ?? "cut-paper";
}
