import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {staticFile} from 'remotion';

// Real CT-scan organ meshes (CC BY 4.0, codepawl/ct-anatomy-glb — see public/anatomy/ATTRIBUTION.md)
// instead of a hand-drawn approximation, for every part that has one.
const ANATOMY_GLB = {
  brain: 's0690_brain.glb', heart: 's0690_heart.glb', lungs: 's0690_lungs.glb', liver: 's0690_liver.glb',
  kidneys: 's0690_kidneys.glb', spine: 's0690_spine.glb', ribcage: 's0690_ribcage.glb', pelvis: 's0690_pelvis.glb',
  'digestive-tract': 's0690_digestive_tract.glb', 'aorta-and-veins': 's0690_aorta_and_veins.glb',
};
// General categorized library (CC-BY-4.0/MIT, non-branded — see public/library/ATTRIBUTION.md):
// electronics, home, vehicle (vehicles + hand/power tools), clothing, and real rigged human
// avatars by profession, pulled from an existing catalog instead of drawn procedurally.
const LIBRARY_GLB = {
  computer_desktop_tower_a01: 'electronics/computer_desktop_tower_a01.glb', computer_keyboard_a01: 'electronics/computer_keyboard_a01.glb',
  computer_monitor_office_a01: 'electronics/computer_monitor_office_a01.glb', phone_reception_b01: 'electronics/phone_reception_b01.glb',
  sofa_soft_b02: 'home/sofa_soft_b02.glb', furniture_table_coffee_low_a01: 'home/furniture_table_coffee_low_a01.glb',
  kitchenware_bowl_c01: 'home/kitchenware_bowl_c01.glb', furniture_workbench_modular_a01: 'home/furniture_workbench_modular_a01.glb',
  vehicle_forklift_blue_a01: 'vehicle/vehicle_forklift_blue_a01.glb', handTool_torque_wrench_a01: 'vehicle/handTool_torque_wrench_a01.glb', powerTool_drill_a01: 'vehicle/powerTool_drill_a01.glb',
  clogs_hospital_a01: 'clothing/clogs_hospital_a01.glb', ppe_gloves_chemical_a01: 'clothing/ppe_gloves_chemical_a01.glb', ppe_eyeProtection_safetyGlasses_a01: 'clothing/ppe_eyeProtection_safetyGlasses_a01.glb',
  'shirt-745d0d18': 'clothing/shirt-745d0d18.glb', 'shoes-8202cb5f': 'clothing/shoes-8202cb5f.glb', 'hat-8508094a': 'clothing/hat-8508094a.glb', 'beanie-hat-25cb3b05': 'clothing/beanie-hat-25cb3b05.glb', 'glasses-d25f2b7d': 'clothing/glasses-d25f2b7d.glb',
  'business-female-01': 'human/business-female-01.glb', 'medical-female-01': 'human/medical-female-01.glb', 'police-male-01': 'human/police-male-01.glb',
  'construction-male-01': 'human/construction-male-01.glb', 'pilot-female-01': 'human/pilot-female-01.glb', 'sports-female-01': 'human/sports-female-01.glb', 'fire-female-01': 'human/fire-female-01.glb',
};

let loaderInstance;
function gltfLoader() { return loaderInstance ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); }
// Loads one real mesh (organ or library object) and normalises it to roughly the same bounding
// size our procedural models use, so the shared camera framing in composition.jsx needs no
// per-asset tuning.
async function loadGlbAsset(publicPath) {
  const gltf = await gltfLoader().loadAsync(staticFile(publicPath));
  const scene = gltf.scene;
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  scene.position.sub(center);
  const wrapper = new THREE.Group(); wrapper.add(scene); wrapper.scale.setScalar(1.15 / maxDim);
  return wrapper;
}
async function loadAnatomyAsset(file) { return loadGlbAsset('anatomy/' + file); }
export async function buildObject(item) {
  const file = LIBRARY_GLB[item];
  if (!file) throw new Error('Unknown library item: ' + item);
  return loadGlbAsset('library/' + file);
}

// Procedural textures (canvas-based, no external assets) — matches the project's existing
// "nothing but code" rule for visuals.
function skinTexture(seed = 1) {
  const s = 256, c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  let a = seed >>> 0;
  const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  ctx.fillStyle = '#c9a894'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * s, y = rnd() * s, r = 1 + rnd() * 3;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(150,110,98,${0.03 + rnd() * 0.05})` : `rgba(222,200,188,${0.03 + rnd() * 0.05})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

const moodPose = { calm: 0, focused: 0.4, distressed: 1 };

// Cheap deterministic 3D value noise (no deps) — used to wrinkle a sphere's surface into
// something that reads as cortex folds (gyri/sulci) instead of a smooth balloon.
function hash3(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c000 = hash3(xi, yi, zi), c100 = hash3(xi + 1, yi, zi), c010 = hash3(xi, yi + 1, zi), c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1), c101 = hash3(xi + 1, yi, zi + 1), c011 = hash3(xi, yi + 1, zi + 1), c111 = hash3(xi + 1, yi + 1, zi + 1);
  const x00 = lerp(c000, c100, u), x10 = lerp(c010, c110, u), x01 = lerp(c001, c101, u), x11 = lerp(c011, c111, u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}
function fbm3(x, y, z) { return (noise3(x, y, z) * 0.6 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.1); }
// Displaces every vertex of a sphere-like geometry radially (from its own centre) by a folded,
// ridge-like pattern — the standard cheap trick for a convincingly non-spherical organic surface.
function wrinkle(geo, amp, freq, seed = 0) {
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const len = v.length() || 1, nx = v.x / len, ny = v.y / len, nz = v.z / len;
    const ridge = 1 - Math.abs(2 * fbm3(nx * freq + seed, ny * freq + seed, nz * freq + seed) - 1); // sharper ridges than plain noise
    const d = 1 + (ridge - 0.5) * 2 * amp;
    pos.setXYZ(i, v.x * d, v.y * d, v.z * d);
  }
  pos.needsUpdate = true; geo.computeVertexNormals();
  return geo;
}

// A limb segment spanning exactly between two joints, so nothing ever floats disconnected.
function segment(a, b, radius, mat) {
  const av = new THREE.Vector3(...a), bv = new THREE.Vector3(...b);
  const len = av.distanceTo(bv);
  const cyl = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.01, len - radius * 1.6), 6, 12), mat);
  cyl.position.copy(av).add(bv).multiplyScalar(0.5);
  cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bv.clone().sub(av).normalize());
  return cyl;
}

// ---- Anatomy: a simplified, stylized humanoid / brain / heart — illustrative diagrams,
// not anatomically exact models. Joint coordinates are explicit so every limb visibly connects.
function buildHuman(mood) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ map: skinTexture(7), roughness: 0.55 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x27304a, roughness: 0.82 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x1c2333, roughness: 0.7 });

  const hipY = -0.15, kneeY = -0.57, footY = -0.99, shoulderY = 0.35, neckTopY = 0.46, headCenterY = 0.60;
  for (const side of [-1, 1]) {
    const hip = [side * 0.13, hipY, 0], knee = [side * 0.13, kneeY, 0], foot = [side * 0.13, footY, 0];
    g.add(segment(hip, knee, 0.095, cloth), segment(knee, foot, 0.075, cloth));
    const footMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.24), shoe);
    footMesh.position.set(side * 0.13, footY - 0.02, 0.06); g.add(footMesh);
  }
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.185, hipY < shoulderY ? shoulderY - hipY : 0.5, 20), cloth);
  torso.position.y = (hipY + shoulderY) / 2; g.add(torso);
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.27, shoulderY - 0.03, 0], elbow = [side * 0.34, shoulderY - 0.33, 0], wrist = [side * 0.30, shoulderY - 0.60, 0];
    g.add(segment(shoulder, elbow, 0.062, cloth), segment(elbow, wrist, 0.05, cloth));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skin); hand.position.set(...wrist); g.add(hand);
  }
  g.add(segment([0, shoulderY, 0], [0, neckTopY, 0], 0.07, skin));
  const head = new THREE.Group(); head.position.y = headCenterY;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 28, 22), skin); cranium.scale.set(0.9, 1.08, 0.95); head.add(cranium);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.85 }));
  hair.scale.set(0.95, 1.05, 1); hair.position.y = 0.04; head.add(hair);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));
    eye.position.set(side * 0.055, 0.01, 0.145); head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.015), new THREE.MeshStandardMaterial({ color: 0x241c18 }));
    brow.position.set(side * 0.055, 0.045 - moodPose[mood] * 0.015, 0.15); brow.rotation.z = side * -0.12 * moodPose[mood]; head.add(brow);
  }
  g.add(head);
  g.userData.head = head; g.userData.mood = mood;
  return g;
}

function buildBrain() {
  const g = new THREE.Group();
  const cortexMat = new THREE.MeshPhysicalMaterial({ color: 0xcfa8ac, emissive: 0x1e3a8a, emissiveIntensity: 0.22, roughness: 0.62, clearcoat: 0.15 });
  const cerebellumMat = new THREE.MeshPhysicalMaterial({ color: 0xb98f96, emissive: 0x1e3a8a, emissiveIntensity: 0.22, roughness: 0.6, clearcoat: 0.1 });
  const stemMat = new THREE.MeshPhysicalMaterial({ color: 0xc9a2a0, roughness: 0.55 });
  // Two cortex lobes: a wrinkled, flattened sphere each, pulled apart just enough to show the
  // longitudinal fissure between them (the groove running front-to-back down the midline).
  for (const side of [-1, 1]) {
    const geo = wrinkle(new THREE.SphereGeometry(0.45, 48, 40), 0.07, 3.4, side * 11);
    const hemi = new THREE.Mesh(geo, cortexMat);
    hemi.scale.set(0.62, 0.82, 1.18); hemi.position.set(side * 0.225, 0.08, 0.02); g.add(hemi);
  }
  const fissure = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.46, 4, 10), new THREE.MeshStandardMaterial({ color: 0x241018, roughness: 0.9 }));
  fissure.rotation.x = Math.PI / 2; fissure.position.set(0, 0.07, 0); g.add(fissure);
  // Cerebellum: smaller, much finer/denser folds (real folia are far tighter than cortex gyri).
  const cerebellum = new THREE.Mesh(wrinkle(new THREE.SphereGeometry(0.26, 40, 32), 0.05, 9, 31), cerebellumMat);
  cerebellum.scale.set(1.15, 0.62, 0.78); cerebellum.position.set(0, -0.3, -0.28); g.add(cerebellum);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.46, 14), stemMat);
  stem.position.set(0, -0.5, -0.1); stem.rotation.x = 0.2; g.add(stem);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const nodes = [];
  let a = 9901;
  const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 14; i++) {
    const theta = rnd() * Math.PI * 2, phi = Math.acos(2 * rnd() - 1), r = 0.3 + rnd() * 0.22;
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), nodeMat.clone());
    n.position.set(Math.sin(phi) * Math.cos(theta) * r * (rnd() > 0.5 ? 1 : -1) + (rnd() > 0.5 ? 0.225 : -0.225) * 0.4, Math.cos(phi) * r * 0.8 + 0.1, Math.sin(phi) * Math.sin(theta) * r * 1.2 + 0.1);
    g.add(n); nodes.push({ mesh: n, phase: rnd() * Math.PI * 2 });
  }
  g.userData.nodes = nodes;
  return g;
}

function buildHeart() {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.4, roughness: 0.3, clearcoat: 0.5 });
  const ventricle = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 22), mat);
  ventricle.scale.set(0.86, 1.15, 0.82); ventricle.rotation.z = 0.25; g.add(ventricle);
  const atrium = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 16), mat); atrium.position.set(-0.15, 0.28, -0.04); g.add(atrium);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.03, 0.26, 0), new THREE.Vector3(-0.06, 0.62, 0.03), new THREE.Vector3(-0.2, 0.7, -0.06),
    new THREE.Vector3(-0.26, 0.14, -0.14), new THREE.Vector3(-0.2, -0.76, -0.14),
  ]);
  const aorta = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.07, 10, false), mat); g.add(aorta);
  const pulse = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.016, 10, 40), new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.5 }));
  g.add(pulse); g.userData.pulse = pulse;
  return g;
}

export async function buildAnatomy(part, mood = 'calm') {
  if (part === 'human') return buildHuman(mood);
  const file = ANATOMY_GLB[part];
  if (!file) throw new Error('Unknown anatomy part: ' + part);
  try { return await loadAnatomyAsset(file); }
  catch (err) {
    if (part === 'brain') return buildBrain();
    if (part === 'heart') return buildHeart();
    throw err; // no procedural fallback exists for this part — fail loudly rather than show the wrong organ
  }
}

export function animateAnatomy(group, part, progress, mood) {
  const t = progress * Math.PI * 2;
  if (part === 'brain' && group.userData.nodes) {
    const rate = mood === 'distressed' ? 9 : 5;
    for (const n of group.userData.nodes) {
      const act = 0.5 + 0.5 * Math.sin(t * rate + n.phase);
      n.mesh.scale.setScalar(0.7 + act * 0.8);
      n.mesh.material.color.setHex(mood === 'distressed' ? 0xf87171 : 0x38bdf8);
    }
  }
  if (part === 'heart' && group.userData.pulse) {
    const beat = Math.pow(Math.max(0, Math.sin(t * 3)), 4);
    group.scale.setScalar(1 + beat * 0.08);
    group.userData.pulse.scale.setScalar(0.9 + beat * 0.4);
    group.userData.pulse.material.opacity = 0.2 + beat * 0.5;
  }
  if (part === 'human' && group.userData.head) {
    const jitter = moodPose[group.userData.mood] ?? 0;
    group.userData.head.rotation.y = Math.sin(t * 1.4) * 0.08 * (1 + jitter) + Math.sin(t * 6) * 0.02 * jitter;
  }
}

// ---- Molecules: a small curated set of well-known, textbook-standard structures (idealised
// geometry for illustration, not crystallographic data). Deliberately NOT LLM-generated, so a
// scene never shows invented chemistry.
const atomMat = {
  C: () => new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.3, clearcoat: 0.5 }),
  H: () => new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.3, clearcoat: 0.4 }),
  O: () => new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.25, roughness: 0.25, clearcoat: 0.6 }),
  N: () => new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.25, roughness: 0.25, clearcoat: 0.6 }),
};
const atomR = { C: 0.11, H: 0.06, O: 0.12, N: 0.12 };
const bondMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.3 });

function molecule(atoms, bonds) {
  const g = new THREE.Group();
  for (const [el, pos] of atoms) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(atomR[el], 18, 14), atomMat[el]());
    m.position.set(...pos); g.add(m);
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (const [i, j] of bonds) {
    const a = new THREE.Vector3(...atoms[i][1]), b = new THREE.Vector3(...atoms[j][1]);
    const len = a.distanceTo(b);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 8), bondMat);
    cyl.position.copy(a).add(b).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    g.add(cyl);
  }
  return g;
}

function waterMolecule() {
  const L = 0.5, ang = (104.5 / 2) * Math.PI / 180;
  return molecule([['O', [0, 0, 0]], ['H', [L * Math.sin(ang), L * Math.cos(ang), 0]], ['H', [-L * Math.sin(ang), L * Math.cos(ang), 0]]], [[0, 1], [0, 2]]);
}
function methaneMolecule() {
  const L = 0.5, d = L / Math.sqrt(3);
  const h = [[d, d, d], [d, -d, -d], [-d, d, -d], [-d, -d, d]];
  return molecule([['C', [0, 0, 0]], ...h.map((p) => ['H', p])], [[0, 1], [0, 2], [0, 3], [0, 4]]);
}
function co2Molecule() {
  const L = 0.55;
  return molecule([['O', [-L, 0, 0]], ['C', [0, 0, 0]], ['O', [L, 0, 0]]], [[0, 1], [1, 2]]);
}
function benzeneMolecule() {
  const R = 0.62, atoms = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; atoms.push(['C', [Math.cos(a) * R, Math.sin(a) * R, 0]]); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; atoms.push(['H', [Math.cos(a) * (R + 0.35), Math.sin(a) * (R + 0.35), 0]]); }
  const bonds = []; for (let i = 0; i < 6; i++) { bonds.push([i, (i + 1) % 6]); bonds.push([i, i + 6]); }
  const g = molecule(atoms, bonds);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.04, 10, 40), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 }));
  g.add(ring); // the delocalised pi system, drawn schematically — not a literal bond
  return g;
}
const molecules = { water: waterMolecule, methane: methaneMolecule, 'carbon-dioxide': co2Molecule, benzene: benzeneMolecule };

export function buildMolecule(name) { return (molecules[name] ?? benzeneMolecule)(); }
