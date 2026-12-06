// Real, end-to-end Animate Engine render tests — no paid LLM call (fixture scenesJs, hand-written against
// the real cut-paper kit), no ElevenLabs call (a synthesized test tone stands in for narration audio).
// Exercises the actual vendored build -> export -> review pipeline inside the real Docker sandbox and
// verifies the resulting MP4 with ffprobe. Skips (not fails) if Docker or the sandbox image isn't available,
// since this suite is intentionally excluded from the default `npm test` (see package.json "test:animate").
import assert from "node:assert/strict";
import {test} from "node:test";
import {execFile,execFileSync} from "node:child_process";
import {mkdtemp,mkdir,rm} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {writePiece} from "../lib/production/animate-piece";
import {runAnimateSandbox,ANIMATE_SANDBOX_IMAGE} from "../lib/production/animate-sandbox";
import type {AnimateSnapshot} from "../lib/production/animate-snapshot";

function dockerAvailable(){
  try{execFileSync("docker",["image","inspect",ANIMATE_SANDBOX_IMAGE],{stdio:"ignore"});return true;}catch{return false;}
}
const SKIP=!dockerAvailable();

async function fixtureTone(dir:string,seconds:number){
  await mkdir(path.join(dir,"voice"),{recursive:true});
  await new Promise<void>((resolve,reject)=>{
    execFile("docker",["run","--rm","--network","none","-v",dir+":/work:rw","--entrypoint","ffmpeg",ANIMATE_SANDBOX_IMAGE,
      "-y","-hide_banner","-loglevel","error","-f","lavfi","-i",`sine=frequency=440:duration=${seconds}`,"-q:a","2","/work/voice/voice.mp3"],
      err=>err?reject(err):resolve());
  });
}

// cut-paper scenes adapted (absolute 1080x1920 coords) from the real upstream beat-cut demo (templates/beat-cut/src/scenes.js)
const cutPaperScenesJs=`
function shot1() {
  cut(rect(-30, -30, W + 60, H + 60, 0), PAL.navy, { key: 'wallN', shadow: false, tear: 0, shade: false, pat: pat.dots('rgba(255,230,180,0.10)', 4, 70) });
  cut(ellipsePts(780, 420, 40, 40, 0, 30), '#f6ecc8', { key: 'moon' });
  spark(500, 1060, 96, { rays: 7, mood: 'focus', key: 'hero' });
  yearTag('night'); capStrip('a fixture render, not a real story');
}
function shot2() {
  cut(rect(-30, -30, W + 60, H + 60, 0), PAL.mint, { key: 'wallM', shadow: false, tear: 0, shade: false, pat: pat.stripes('rgba(255,255,255,0.18)', 30, 80) });
  cut(ellipsePts(780, 420, 80, 80, 0, 36), PAL.yellow, { key: 'sun', crayon: '#e6b23a' });
  spark(500, 960, 110, { rays: 8, mood: 'happy', key: 'hero' });
  yearTag('morning'); capStrip('build -> export -> review, for real');
}
`;

function fixtureSnapshot(seconds:number,captions:boolean,style:AnimateSnapshot["style"]="cut-paper"):AnimateSnapshot{
  const half=seconds/2;
  return {
    engine:"ANIMATE",style,music:false,musicGenre:"cinematic-ambient",captions,videoCategory:"documentary",
    audioFile:"fixture.mp3",durationSec:seconds,topic:"Fixture render test (Türkçe karakter: ışık, çağ)",
    shots:[
      {key:"shot1",title:"Night",narrationPassage:"test",visualDescription:"a navy night wall with a moon",environment:"night",cameraAngle:"wide",cameraMovement:"none",lighting:"cool",t0:0,t1:half,characterRequirements:[]},
      {key:"shot2",title:"Morning",narrationPassage:"test",visualDescription:"a mint morning wall with a sun",environment:"morning",cameraAngle:"wide",cameraMovement:"none",lighting:"warm",t0:half,t1:seconds,characterRequirements:[]},
    ],
    narration:captions?[{t0:0,t1:half,text:"Işık çağı başlıyor"},{t0:half,t1:seconds,text:"and the morning grows"}]:[],
  };
}

// math scenes adapted from the real vendored styles/math/kit.js API (axes, a drawn-on graph, TeX typesetting,
// a tracking dot with a live readout, the pi-shaped hero) — proves a second, very different style's kit still
// builds and renders through the real sandbox pipeline, not just cut-paper's.
const mathScenesJs=`
function shot1() {
  fillAll(MC.bg);
  mathTag('parabola');
  const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 });
  graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5, area: 0.18 });
  writeTex([mv('y', MC.white), '=', mv('x', MC.yellow, { sup: '2' })], 540, 260, 70, 1, { align: 'center' });
  piHero(860, 1700, 1, { mood: 'happy' });
}
function shot2() {
  fillAll(MC.bg);
  mathTag('tracking the curve');
  const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 });
  graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5 });
  const x = lerp(-2, 2, clamp((F % 60) / 60));
  const y = x * x, [px, py] = A.to(x, y);
  dropLines(A, x, y, { al: 0.6 });
  trackDot(px, py, MC.yellow);
  readout('y', y, 2, 120, 1650, 54, { align: 'left' });
  piHero(860, 1700, 1, { mood: 'wow', look: [x, y] });
}
`;

// three-d scenes using the real vendored styles/three-d kit.src.js wrapper (scene3D/light3D/add3D/
// camera3D/draw3D over this project's own bundled Three.js) — proves real WebGL renders inside the
// sandbox's headless Chromium (no GPU on the host/CI) and that two primitives compose into one object.
const threeDScenesJs=`
function shot1() {
  fillAll('#0b1420');
  monoText('ORBITING CUBE', 90, 170, 56, '#fff');
  scene3D();
  light3D('cool');
  add3D('cube', { position: [0, 0, 0], rotation: [TT * 0.4, TT * 0.6, 0], color: 0x68daf0, material: 'metal' });
  camera3D([Math.sin(TT * 0.4) * 5.4, 1.2, Math.cos(TT * 0.4) * 5.4]);
  draw3D();
}
function shot2() {
  fillAll('#0b1420');
  monoText('ROCKET (CONE + CYLINDER)', 90, 170, 44, '#fff');
  scene3D();
  light3D('warm');
  add3D('cylinder', { size: 1, position: [0, -0.4, 0], color: 0xf2bb73 });
  add3D('cone', { size: 0.9, position: [0, 1.0, 0], color: 0xf2673d });
  camera3D([Math.sin(TT * 0.5) * 4.5, 0.6, Math.cos(TT * 0.5) * 4.5]);
  draw3D();
}
`;

// isometric scenes using the real vendored styles/isometric/kit.js (isoBox/isoPlates/isoMug/cubeBot) —
// hand-written against its real function signatures, not the upstream demo (which relies on
// TIMELINE.cues entries this project's integration never populates; cu.* would be undefined there).
const isometricScenesJs=`
function shot1() {
  setIso({ ox: 540, oy: 1100, u: 1.05 });
  isoPlates(-210, -180, 0, 420, 360, [{ h: 16, r: 44 }, { h: 14, gap: 6, inset: 10, r: 38 }]);
  isoBox(-175, -150, 30, 320, 215, 60, { r: 20 });
  isoMug(170, -128, 30, 30, 52);
  cubeBot(60, 60, 90, 74, { key: 'hero', hop: [0.6], look: 0.3 });
  isoTag('01', 'desk');
  isoCaption('a simple isometric desk');
}
function shot2() {
  setIso({ ox: 540, oy: 1020, u: 1.0 });
  isoPlates(-200, -170, 0, 400, 340, [{ h: 18, r: 46 }]);
  isoGrid(3, 3, (i, j) => {
    const h = 40 + spring(TT, 0.1 + (i + j) * 0.08, { k: 200, damp: 0.6 }) * 40;
    isoBox(-160 + i * 110, -130 + j * 110, 18, 90, 90, h, { r: 14 });
  });
  cubeBot(180, 180, 150, 70, { key: 'hero2', look: -0.4 });
  isoTag('02', 'grid');
  isoCaption('a grid of blocks rising');
}
`;

// crosshatch scenes using the real vendored styles/crosshatch/kit.js (paperSheet/darkWorld/dotHero/
// inkTag/inkCaption) — proves the 4 newly-vendored styles (crosshatch/riso/sketchbook/pixel) actually
// render through the real sandbox, not just "the kit.js file exists and looks safe".
const crosshatchScenesJs=`
function shot1() {
  paperSheet('sheet1');
  inkTag('fixture');
  dotHero(540, 1000, 140, { mood: 'happy' });
  inkCaption('a fixture render, not a real story');
}
function shot2() {
  darkWorld('dark1');
  dotHero(540, 1000, 140, { dark: true, mood: 'wow' });
  inkCaption('ink and crosshatch, for real');
}
`;

// riso scenes using the real vendored styles/riso/kit.js (STYLE.backdrop/STYLE.hero print their own
// sheet/layer internally; risoTag/risoCaption are the style's deferred caption helpers)
const risoScenesJs=`
function shot1() {
  STYLE.backdrop('#dce8ea');
  risoTag('fixture');
  STYLE.hero(540, 1000, 240, { mood: 'happy' });
  risoCaption('a fixture render, not a real story');
}
function shot2() {
  STYLE.backdrop('#f0d9c8');
  STYLE.hero(540, 1000, 240, { mood: 'wow', look: [0.3, -0.2] });
  risoCaption('three inks, overprinted for real');
}
`;

// sketchbook scenes using the real vendored styles/sketchbook/kit.js (sketchPage/doodleHero/pageTag/pageCaption)
const sketchbookScenesJs=`
function shot1() {
  sketchPage({ grid: 'dots' });
  pageTag('fixture');
  doodleHero(540, 1000, 240, { mood: 'happy', legs: true, step: 0.4 });
  pageCaption(['a fixture render, not a real story']);
}
function shot2() {
  sketchPage({ grid: 'ruled', tint: SK.terra, tintA: 0.08 });
  doodleHero(540, 1000, 240, { mood: 'wow', arms: [1.2, 1.4] });
  pageCaption(['graphite and one accent, for real']);
}
`;

// pixel scenes using the real vendored styles/pixel/kit.js (lowres/pfill/pellipse/pixHero/pixTag/pixCaption) —
// everything inside lowres() is in low-res pixel coordinates, per the kit's own doc comment.
const pixelScenesJs=`
function shot1() {
  lowres(8, (w, h) => {
    pfill(PAL16.night);
    pellipse(w / 2, h * 0.3, 10, 10, PAL16.yellow);
    pixHero(w / 2, h * 0.65, 8, { mood: 'happy' });
  });
  pixTag('fixture');
  pixCaption('a fixture render, not a real story');
}
function shot2() {
  lowres(8, (w, h) => {
    pfill(PAL16.ink);
    pixHero(w / 2, h * 0.6, 10, { mood: 'wow', look: [0.4, -0.3] });
  });
  pixCaption('bitmap font and dithering, for real');
}
`;

test("cut-paper fixture: 10s vertical render produces a valid, correctly-sized MP4",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(10,true);
    await writePiece(dir,snapshot,cutPaperScenesJs,"");
    await fixtureTone(dir,10);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number;codec_name?:string}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!, audio=probe.streams.find(s=>s.codec_type==="audio");
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(audio,"expected a muxed audio stream (the fixture voice track)");
    assert.ok(Math.abs(Number(probe.format.duration)-10)<1,"duration should be close to the requested 10s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("cut-paper fixture: 8s render without captions still produces a valid MP4 (no SRT burn)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(8,false);
    await writePiece(dir,snapshot,cutPaperScenesJs,"");
    await fixtureTone(dir,8);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.equal(result.video,"renders/final.mp4","without captions, export should not produce final-captions.mp4");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("math fixture: 9s vertical render produces a valid MP4 using the math kit (axes, TeX, tracking dot)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(9,true,"math");
    await writePiece(dir,snapshot,mathScenesJs,"");
    await fixtureTone(dir,9);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-9)<1,"duration should be close to the requested 9s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("three-d fixture: 8s vertical render produces a valid MP4 using real WebGL (scene3D/add3D/draw3D)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(8,true,"three-d");
    await writePiece(dir,snapshot,threeDScenesJs,"");
    await fixtureTone(dir,8);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-8)<1,"duration should be close to the requested 8s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("isometric fixture: 9s vertical render produces a valid MP4 using the isometric kit (isoBox/isoPlates/cubeBot)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(9,true,"isometric");
    await writePiece(dir,snapshot,isometricScenesJs,"");
    await fixtureTone(dir,9);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-9)<1,"duration should be close to the requested 9s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("crosshatch fixture: 8s vertical render produces a valid MP4 using the crosshatch kit (paperSheet/dotHero/darkWorld)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(8,true,"crosshatch");
    await writePiece(dir,snapshot,crosshatchScenesJs,"");
    await fixtureTone(dir,8);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-8)<1,"duration should be close to the requested 8s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("riso fixture: 8s vertical render produces a valid MP4 using the riso kit (STYLE.backdrop/STYLE.hero print plates)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(8,true,"riso");
    await writePiece(dir,snapshot,risoScenesJs,"");
    await fixtureTone(dir,8);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-8)<1,"duration should be close to the requested 8s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("sketchbook fixture: 9s vertical render produces a valid MP4 using the sketchbook kit (sketchPage/doodleHero)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(9,true,"sketchbook");
    await writePiece(dir,snapshot,sketchbookScenesJs,"");
    await fixtureTone(dir,9);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-9)<1,"duration should be close to the requested 9s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("pixel fixture: 8s vertical render produces a valid MP4 using the pixel kit (lowres/pixHero/pixTag/pixCaption)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(8,true,"pixel");
    await writePiece(dir,snapshot,pixelScenesJs,"");
    await fixtureTone(dir,8);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-8)<1,"duration should be close to the requested 8s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});
