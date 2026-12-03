// Styles really vendored (vendor/animate/styles/<id>) and verified end-to-end vs. styles that exist
// upstream (cth9191/animate @ 7e5eb56) but aren't wired in yet. The UI must only ever offer `available`.
export const ANIMATE_STYLES = [
  {id: "cut-paper", label: "Cut Paper", available: true},
  {id: "math", label: "Math", available: true},
  {id: "crosshatch", label: "Crosshatch", available: false},
  {id: "riso", label: "Riso Print", available: false},
  {id: "sketchbook", label: "Sketchbook", available: false},
  {id: "pixel", label: "Pixel", available: false},
  {id: "isometric", label: "Isometric", available: false},
] as const;
export type AnimateStyleId = (typeof ANIMATE_STYLES)[number]["id"];
export const AVAILABLE_ANIMATE_STYLES = ANIMATE_STYLES.filter(s => s.available).map(s => s.id) as AnimateStyleId[];
export function pickAutomaticStyle(topic: string): AnimateStyleId {
  return /\b(math|equation|geometry|formula|physics|probability|calculus|algebra|theorem|proof)\b/i.test(topic) ? "math" : "cut-paper";
}
