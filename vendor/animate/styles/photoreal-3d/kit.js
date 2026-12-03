// =====================================================================
//  styles/photoreal-3d/kit.js — SPIKE (Phase 0): proves the sandbox can run a real Three.js/WebGL
//  scene end to end (build -> export -> review -> mux) with --network none, inside the existing
//  animate render sandbox. three.bundle.js (a separate build part, concatenated right before this
//  file) is an offline esbuild IIFE bundle of node_modules/three — no CDN, no <script src>.
//  Not LLM-authored yet; this is a hand-written placeholder scene to measure feasibility/timing.
//  This style's piece.json overrides "build" to skip kit/core.js + kit/morph.js entirely (this
//  kit defines its own window.renderFrame, not the Canvas2D era/camera model).
// =====================================================================
const STYLE = {name: "photoreal-3d"};

(function () {
  let renderer, scene, camera, mesh;
  function ensureScene() {
    if (renderer) return;
    const canvas = document.getElementById("c");
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
    renderer.setSize(W, H, false);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 50);
    scene.add(new THREE.HemisphereLight(0xe6f8ff, 0x223344, 1.1));
    const key = new THREE.DirectionalLight(0xfff6ee, 2.2);
    key.position.set(2, 3, 4);
    scene.add(key);
    mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.MeshStandardMaterial({color: 0x4fa8e0, roughness: 0.35, metalness: 0.25}),
    );
    scene.add(mesh);
  }
  function renderFrame(t) {
    ensureScene();
    const p = (t % DURATION) / DURATION;
    mesh.rotation.y = p * Math.PI * 2;
    camera.position.set(Math.sin(p * Math.PI * 2) * 4, 1.5, Math.cos(p * Math.PI * 2) * 4);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  window.renderFrame = renderFrame;
})();
