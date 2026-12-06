// =====================================================================
//  styles/three-d/kit.src.js — a thin wrapper over this project's own Three.js bundle
//  (three.bundle.js, concatenated right before this file by scripts/build-three-d-kit.mjs into the
//  generated styles/three-d/kit.js) giving the LLM's scenes.js a small, safe API instead of raw
//  Three.js: scene3D() / light3D() / add3D() / camera3D() / draw3D().
//  Renders an offscreen WebGL scene, then composites it onto the main 2D canvas (#c) with
//  ctx.drawImage() — the same technique kit/core.js's drawAsset() uses for embedded images.
//  Deterministic, stateless-per-frame: renderEra() may call a shot function for any frame in any
//  order, so every shot must rebuild its scene from TT/F each call via scene3D()+add3D() — never
//  rely on a mesh or scene surviving between frames. Only the WebGLRenderer itself (expensive to
//  create) is kept as a lazy singleton; it holds no scene content between calls.
//  Needs from the piece head: W, H. Render state: ctx, screen() (kit/core.js).
// =====================================================================
let _r3 = null, _canvas3 = null, _scene3 = null, _cam3 = null;

function ensure3D(w, h) {
  if (!_canvas3) _canvas3 = document.createElement('canvas');
  _canvas3.width = w; _canvas3.height = h;
  if (!_r3) {
    _r3 = new THREE.WebGLRenderer({ canvas: _canvas3, antialias: true, alpha: true, preserveDrawingBuffer: true });
    _r3.shadowMap.enabled = true;
    _r3.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  _r3.setSize(w, h, false);
  return _r3;
}
// starts a fresh scene + camera for this draw. Call once per shot function call, before light3D/add3D.
// w, h: the offscreen render resolution (not the screen placement — see draw3D). fov: camera field of view.
function scene3D(w = 900, h = 900, fov = 39) {
  ensure3D(w, h);
  _scene3 = new THREE.Scene();
  _cam3 = new THREE.PerspectiveCamera(fov, w / h, 0.1, 50);
  _cam3.position.set(0, 0, 5.4);
  return _scene3;
}
// a hemisphere + directional light pair, tinted by mood. Call once after scene3D(). The key light
// casts shadows (received by meshes and the 'ground' shape) for real depth instead of flat lighting.
function light3D(mood = 'cool') {
  const sky = mood === 'warm' ? 0xffe3ba : mood === 'neutral' ? 0xffffff : 0xe8fbff;
  _scene3.add(new THREE.HemisphereLight(sky, 0x13395d, 2));
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4;
  key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 20;
  key.shadow.bias = -0.002;
  _scene3.add(key);
}
const SHAPES_3D = {
  sphere: () => new THREE.SphereGeometry(0.66, 36, 28),
  cube: () => new THREE.BoxGeometry(0.96, 0.96, 0.96),
  cone: () => new THREE.ConeGeometry(0.6, 1.25, 32),
  ring: () => new THREE.TorusGeometry(0.56, 0.17, 20, 48),
  cylinder: () => new THREE.CylinderGeometry(0.58, 0.58, 1.1, 28),
  pyramid: () => new THREE.ConeGeometry(0.68, 1.15, 4),
  diamond: () => new THREE.OctahedronGeometry(0.62, 0),
  capsule: () => new THREE.CapsuleGeometry(0.42, 0.7, 8, 20),
  ground: () => new THREE.PlaneGeometry(20, 20),
};
// groups several add3D() meshes so they move as one compound object (e.g. a cone + a cylinder for a
// rocket). Pass the returned group as add3D's `parent` argument. o: position [x,y,z], rotation [x,y,z].
function group3D(o = {}) {
  const g = new THREE.Group();
  if (o.position) g.position.set(...o.position);
  if (o.rotation) g.rotation.set(...o.rotation);
  _scene3.add(g);
  return g;
}
// adds one mesh to the current scene3D() (or to `parent`, a group3D(), to move it together with other
// meshes) and returns it. shape: one of SHAPES_3D's keys — including 'ground' (a large horizontal plane,
// shadow-catcher for grounding objects; auto-rotated flat unless you pass your own `rotation`).
// o: size (uniform scale), position [x,y,z], rotation [x,y,z] in radians, color (a hex number, e.g.
// 0x68daf0), material: 'ceramic' (default, matte) | 'metal' (reflective) | 'glass' (real transmission/
// refraction, not just transparency), emissive (hex, e.g. 0xff8822 — a self-lit glow for screens/engines/
// circuitry) and emissiveIntensity (default 1.4 when emissive is set).
function add3D(shape, o = {}, parent) {
  const geo = (SHAPES_3D[shape] || SHAPES_3D.sphere)();
  const mat = new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0x68daf0,
    roughness: o.material === 'metal' ? 0.16 : o.material === 'glass' ? 0.05 : 0.36,
    metalness: o.material === 'metal' ? 0.8 : 0,
    transmission: o.material === 'glass' ? 1 : 0,
    thickness: o.material === 'glass' ? 0.6 : 0,
    ior: 1.5,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissive ? (o.emissiveIntensity ?? 1.4) : 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  if (shape === 'ground') mesh.rotation.x = -Math.PI / 2;
  mesh.castShadow = o.material !== 'glass';
  mesh.receiveShadow = true;
  if (o.size) mesh.scale.setScalar(o.size);
  if (o.position) mesh.position.set(...o.position);
  if (o.rotation) mesh.rotation.set(...o.rotation);
  (parent || _scene3).add(mesh);
  return mesh;
}
// points the camera. pos/lookAt default to a straight-on shot if omitted.
function camera3D(pos, lookAt) {
  _cam3.position.set(...(pos || [0, 0, 5.4]));
  _cam3.lookAt(...(lookAt || [0, 0, 0]));
}
// renders the current scene3D() and composites it onto the main 2D canvas at screen rect (x, y, w, h).
// Defaults to a centred square filling most of the frame. Call last, after add3D/camera3D for this frame.
function draw3D(x, y, w, h) {
  w = w ?? Math.min(W, H) * 0.78; h = h ?? w;
  x = x ?? (W - w) / 2; y = y ?? (H - h) / 2;
  _r3.render(_scene3, _cam3);
  ctx.save(); screen();
  ctx.drawImage(_canvas3, x, y, w, h);
  ctx.restore();
}

const STYLE = { name: 'three-d', paper: '#0b1420', ones: true };
