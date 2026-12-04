# three-d style

A real 3D style: each shot is drawn with this project's own Three.js (WebGL), not Canvas2D shapes
pretending to be 3D. Use it when the subject is genuinely a 3D object, mechanism or spatial layout —
prefer `cut-paper`/`math` for flat diagrams, text-heavy explainers or anything 2D is honestly better at.

Only use the functions below, never `THREE.*` directly — they already handle the renderer,
compositing onto the main canvas, and sane defaults. You still have every `kit/core.js` helper
(`fillAll`, `monoText`, `ink`, …) for backgrounds, titles and 2D annotations around the 3D render.

## The one hard rule: every frame is independent

Your shot function may be called for ANY frame, in ANY order, more than once, and never in a fixed
sequence — there is no "last frame" to build on. So on every call: `scene3D()` first (wipes any old
scene), then `light3D()` + one or more `add3D()` to rebuild the object exactly as it should look at
the current time, using only `TT` (seconds since this shot started) or `F` (absolute frame) to decide
positions/rotations/colors. Never keep your own mutable variables across calls — there are none to
keep; each call starts a brand new JS function scope.

## Functions

### `scene3D(w = 900, h = 900, fov = 39)`
Starts a fresh offscreen 3D scene for this draw. Call this first, once, before anything else 3D.
`w`/`h` are the **render resolution** of the offscreen canvas (not where it lands on screen — that's
`draw3D`). Returns the `THREE.Scene` if you need to add something `add3D` doesn't cover (rare).

### `light3D(mood = 'cool')`
Adds a hemisphere + directional light pair. `mood`: `'cool'` (default, cyan-ish sky) | `'warm'`
(amber sky) | `'neutral'` (white). Call once, after `scene3D()`. The directional (key) light casts
real shadows — any mesh with `receiveShadow` (the default; see `add3D`) will show them, which is what
makes a `'ground'` shape underneath an object read as grounded instead of floating.

### `group3D(o = {})`
Starts a group so several `add3D()` meshes move together as one compound object — e.g. a cone + a
cylinder + a ring becomes a rocket you can spin/orbit as a whole instead of rotating three separate
meshes in sync by hand. Pass the returned group as the third argument (`parent`) to every `add3D`
call that belongs to it. `o.position`/`o.rotation`: same shape as `add3D`'s. Prefer this over many
unrelated top-level `add3D` calls whenever a shot's subject is naturally more than one primitive —
it's the main way to get genuinely detailed scenes out of a handful of basic shapes.
```js
const rocket = group3D({ position: [0, Math.sin(TT) * 0.3, 0], rotation: [0, TT * 0.4, 0] });
add3D('cone', { position: [0, 1.1, 0], color: 0xe4e9ee }, rocket);
add3D('cylinder', { position: [0, 0, 0], color: 0xe4e9ee, material: 'metal' }, rocket);
add3D('ring', { position: [0, -0.7, 0], size: 0.7, color: 0xff8822, emissive: 0xff5500 }, rocket);
```

### `add3D(shape, o = {}, parent)`
Adds one mesh and returns it (keep the return value if you want to nudge it again later in the same
call, e.g. to stack a second shape on top). Call it once per primitive — combine several calls (plumbed
through one `group3D()` via `parent` when they belong together) to build a compound object.

- `shape`: one of `'sphere' | 'cube' | 'cone' | 'ring' | 'cylinder' | 'pyramid' | 'diamond' | 'capsule' | 'ground'`.
  `'ground'` is a large horizontal plane (a shadow-catching floor — see `light3D`); it auto-rotates flat,
  so only set `o.position` (e.g. `[0, -1.1, 0]`) unless you deliberately want it tilted.
- `parent`: omit to add straight to the scene, or pass a `group3D()` to move with that group.
- `o.size`: uniform scale (number, default 1).
- `o.position`: `[x, y, z]` (default `[0,0,0]`). The default camera sits at `z=5.4` looking at the
  origin, so roughly `-2..2` on each axis stays in frame.
- `o.rotation`: `[x, y, z]` in radians. Make this a function of `TT`/`F` for spin/orbit, e.g.
  `[0, TT * 0.6, 0]`.
- `o.color`: a hex number, e.g. `0x68daf0` (not a CSS string).
- `o.material`: `'ceramic'` (default, matte) | `'metal'` (reflective) | `'glass'` (real light
  transmission/refraction — use sparingly, it's the most expensive material to render).
- `o.emissive` / `o.emissiveIntensity`: a self-lit glow (hex color, default intensity `1.4`) for
  screens, engine cores, circuitry or any part that should look lit from within rather than reflecting
  the scene lights.

Spend the extra primitives and the group/shadow/emissive options on making each shot a real, detailed
composition (a labeled machine with moving parts, a grounded object with a contact shadow, a glowing
core) rather than one bare shape floating in empty space — that's what separates this style from a
placeholder render.

### `camera3D(pos, lookAt)`
Moves the camera. `pos`: `[x,y,z]` (default `[0,0,5.4]`). `lookAt`: `[x,y,z]` (default `[0,0,0]`).
Call after your `add3D` calls, before `draw3D`. Make `pos` a function of `TT` for an orbit/push:
```js
camera3D([Math.sin(TT * 0.5) * 5.4, 1, Math.cos(TT * 0.5) * 5.4], [0, 0, 0]);
```

### `draw3D(x, y, w, h)`
Renders the scene and composites it onto the visible canvas. Call this LAST, once, after every
`add3D`/`camera3D` for this frame. All four args are optional — omitted, it centers a square filling
most of the frame. Pass explicit screen coordinates (in the piece's 1080×1920 space) to place it
elsewhere, e.g. to leave room for a title drawn with `monoText` above it.

## A complete shot

```js
function shot1() {
  fillAll('#0b1420');
  monoText('ORBITING CUBE', 90, 160, 54, '#fff');
  scene3D();
  light3D('cool');
  add3D('ground', { position: [0, -1.1, 0], color: 0x0e1c2b });
  const rig = group3D({ rotation: [0, TT * 0.6, 0] });
  add3D('cube', { position: [0, 0, 0], rotation: [TT * 0.4, 0, 0], color: 0x68daf0, material: 'metal' }, rig);
  add3D('ring', { position: [0, 0, 0], size: 1.3, color: 0xff8822, emissive: 0xff5500 }, rig);
  camera3D([Math.sin(TT * 0.4) * 5.4, 1.2, Math.cos(TT * 0.4) * 5.4]);
  draw3D();
}
```

## What this style is not

No `window.renderFrame` override, no custom `piece.json` `"build"` list — this style plugs into the
normal renderer (`kit/morph.js`) exactly like every other style, via the `STYLE` object at the bottom
of the generated `kit.js`. That means hard cuts between shots, deterministic per-frame capture, and
the same build/export/review pipeline every other style uses, all for free. The tradeoff: no camera
bridges/morphs between shots (this project's integration never uses them for any style — see
`kit/morph.js`), so plan hard cuts between 3D shots, not cross-fades.
