# Vendored subset of cth9191/animate

- Source: https://github.com/cth9191/animate
- Pinned commit: `7e5eb56feb2dd573f890e1b7b34748af43d58263` (do not auto-update; re-vendor deliberately)
- License: MIT (see `LICENSE`), Copyright (c) 2026 cth9191

## What's vendored and why

Only the parts that are real, runnable Node/browser code — not the Claude-Code-authoring
workflow (`SKILL.md`, `craft.md`, `grammar/*.md`, `intake.md`) that the upstream repo is actually
built around:

- `tools/build.mjs`, `tools/export.mjs`, `tools/review.mjs`, `tools/textcheck.mjs`, `tools/gpu.mjs`
- `kit/core.js`, `kit/morph.js`, `kit/board.js`, `kit/score-head.js`, `kit/score-tail.js`
- `styles/cut-paper/*`, `styles/math/*`, `styles/isometric/*`, `styles/crosshatch/*`, `styles/riso/*`,
  `styles/sketchbook/*`, `styles/pixel/*` — all 7 real Canvas2D styles upstream ships, each just
  `kit.js` + `STYLE.md` (their `demo/` folders and `sample.png` reference images are upstream
  authoring aids, not runtime dependencies, so they're not copied). `styles/three-d/*` and
  `styles/photoreal-3d/*` are this project's own original styles — not from upstream, see below.
  Re-run `npm run db:seed-skills` after vendoring a style so its `animate-kit-<style>` Skill row
  (lib/production/skills.ts) gets seeded — `AVAILABLE_ANIMATE_STYLES` drives that loop automatically.

Not vendored: `tools/voice.mjs`/`beats.mjs` (this app's own ElevenLabs + word-alignment pipeline
already does voice timing — `lib/production/voice.ts` — so the upstream Python/faster-whisper path
isn't needed), `tools/capture.mjs`/`compare.mjs`/`framehash.mjs`/`gallery.mjs`/`still.mjs`/`storyboard.mjs`/`tile.mjs`
(authoring-time helpers, not part of the render path this app drives), `examples/`, `templates/` (used as
reference only, not copied verbatim).

## Deviations from upstream (both required to run Chromium inside the sandbox container)

1. `tools/export.mjs`: `chromium.launch({ args: BASE_ARGS })` → `BASE_ARGS` gets `--no-sandbox` and
   `--disable-dev-shm-usage` appended. The render sandbox container already provides the isolation
   (own namespace, `--network none`, resource limits — see `docker/animate-sandbox/`); Chromium's own
   setuid/user-namespace sandbox is redundant there and unreliable under Docker Desktop on Windows.
2. `tools/review.mjs`: same two flags added to its `chromium.launch({ args: ... })` call.

No other lines changed. Re-diff against upstream at the pinned commit before upgrading.
