// Regenerates vendor/animate/styles/three-d/kit.js = three.bundle.js (an offline esbuild IIFE bundle
// of node_modules/three, built once and checked in — see git history for how it was produced) +
// kit.src.js (the hand-written wrapper, kept separate so scripts/seed-skills.ts can feed the LLM just
// the wrapper, not the whole bundled Three.js source). Re-run after editing kit.src.js or re-bundling.
// Self-check: tools/build.mjs hard-fails the whole piece if any assembled line matches data:/http(s)://
// (meant to catch embedded assets/links, not library code) — verify the bundle still passes before
// shipping, since a future `npm update three` could reintroduce a license/doc URL during minification.
import {readFileSync, writeFileSync} from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "vendor", "animate", "styles", "three-d");
const bundle = readFileSync(path.join(DIR, "three.bundle.js"), "utf8");
const wrapper = readFileSync(path.join(DIR, "kit.src.js"), "utf8");
const out = bundle.replace(/\s*$/, "\n") + wrapper;

const bad = out.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => /data:[a-z]+\/|https?:\/\//i.test(l));
if (bad.length) {
  console.error("three-d kit.js would fail build.mjs's forbidden-pattern check:", bad.slice(0, 5).map(([n, l]) => `${n}: ${l.trim().slice(0, 80)}`).join(" | "));
  process.exit(1);
}
writeFileSync(path.join(DIR, "kit.js"), out);
console.log(`built ${path.join(DIR, "kit.js")}: ${out.split("\n").length} lines`);
