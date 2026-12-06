// Reliability / edge-case coverage (owner's brief, section 30), using the same free/mock technique
// as tests/animate-render.test.ts: hand-written fixtures and mocks, never a real paid LLM call.
//
// Most tests here render a deliberately-bad fixture through the REAL Docker sandbox and check it
// fails (or degrades) cleanly rather than hanging or corrupting output — skipped, not failed, when
// Docker/the sandbox image isn't available, same convention as the rest of this suite.
//
// The duplicate-job-start test is different: it calls the real, unmodified `exportAnimateJob` from
// lib/production/animate-render.ts with every one of its dependencies (@/lib/db, storage, mp4,
// animate-scene, animate-score, animate-sandbox) replaced by an in-memory fake via node:test's
// module mocking, so it needs neither Docker nor a database — but it does need
// `--experimental-test-module-mocks` (Node >=22.3; this repo's runtime is newer). Run it with:
//   node --experimental-test-module-mocks --import tsx --test tests/reliability.test.ts
import assert from "node:assert/strict";
import {test,mock} from "node:test";
import {execFile,execFileSync} from "node:child_process";
import {mkdtemp,mkdir,rm,writeFile} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {writePiece} from "../lib/production/animate-piece";
import {runAnimateSandbox,ANIMATE_SANDBOX_IMAGE} from "../lib/production/animate-sandbox";
import {buildDeterministicReport} from "../lib/production/quality-loop";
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

function fixtureSnapshot(seconds:number,overrides:Partial<AnimateSnapshot> = {}):AnimateSnapshot{
  const half=seconds/2;
  return {
    engine:"ANIMATE",style:"cut-paper",music:false,musicGenre:"cinematic-ambient",captions:false,videoCategory:"documentary",
    audioFile:"fixture.mp3",durationSec:seconds,topic:"Reliability fixture (not AI-generated)",
    shots:[
      {key:"shot1",title:"a",narrationPassage:"x",visualDescription:"x",environment:"night",cameraAngle:"x",cameraMovement:"x",lighting:"cool",t0:0,t1:half,characterRequirements:[]},
      {key:"shot2",title:"b",narrationPassage:"x",visualDescription:"x",environment:"morning",cameraAngle:"x",cameraMovement:"x",lighting:"warm",t0:half,t1:seconds,characterRequirements:[]},
    ],
    narration:[],
    ...overrides,
  };
}

// ---- 1. malformed/invalid JS: build.mjs runs the concatenated script through node:vm first and
// exits 1 with "syntax error: ..." before any browser/Playwright step — so this must fail in
// seconds, at stage "build", never hang. (vendor/animate/tools/build.mjs:93)
test("malformed scenes.js fails cleanly at the build stage, not a hang or a crash",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"reliability-test-"));
  try{
    const snapshot=fixtureSnapshot(6);
    await writePiece(dir,snapshot,"function shot1() { this is not valid javascript !!! (((",  "");
    await fixtureTone(dir,6);
    const result=await runAnimateSandbox(dir);
    assert.equal(result.ok,false);
    assert.equal(result.stage,"build");
    assert.ok(result.build && result.build.exit!==0);
    assert.match(result.build!.out,/syntax error/i);
  }finally{await rm(dir,{recursive:true,force:true});}
});

// ---- 2. missing asset: no voice/voice.mp3 at all (the one external asset this pipeline feeds a
// piece). run.mjs (vendor/animate-runner/run.mjs) only *skips* the mp3->wav conversion when the mp3
// is absent and falls through to build/export; export.mjs still expects piece.json's voice.file to
// exist. Proves the sandbox reports a clean failure rather than hanging.
test("a piece with no voice asset at all fails cleanly rather than hanging",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"reliability-test-"));
  try{
    const snapshot=fixtureSnapshot(6);
    const scenesJs=`function shot1(){ cut(rect(-30,-30,W+60,H+60,0), PAL.navy, {key:'bg1'}); spark(500,900,100,{rays:7,mood:'focus',key:'hero'}); }
function shot2(){ cut(rect(-30,-30,W+60,H+60,0), PAL.mint, {key:'bg2'}); spark(500,900,110,{rays:8,mood:'happy',key:'hero'}); }`;
    await writePiece(dir,snapshot,scenesJs,"");
    // deliberately never call fixtureTone(): voice/ doesn't even exist
    const result=await runAnimateSandbox(dir);
    assert.equal(result.ok,false,"ok:true with no voice asset would mean the pipeline silently produced a mis-mastered video");
    assert.ok(result.stage,"a stage must still be reported");
  }finally{await rm(dir,{recursive:true,force:true});}
});

// ---- 3. heavy Unicode: Turkish, Arabic (RTL), CJK and emoji together, drawn for real through
// capStrip/yearTag and (captions:true) the kinetic caption system, then checked by the real
// textcheck.mjs pass. Extends the single Turkish-character fixture already in
// tests/animate-render.test.ts's fixtureSnapshot to a harder multi-script mix.
test("heavy Unicode (Turkish, Arabic RTL, CJK, emoji) in on-screen text and captions still renders a valid MP4",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"reliability-test-"));
  try{
    const seconds=8,half=4;
    const snapshot=fixtureSnapshot(seconds,{
      captions:true,topic:"Unicode fixture: Işık çağı, 你好世界, مرحبا, 🌙✨",
      narration:[{t0:0,t1:half,text:"Işık çağı başlıyor 🌙 你好世界"},{t0:half,t1:seconds,text:"مرحبا بالعالم ☀️ günaydın"}],
    });
    const scenesJs=`
function shot1() { cut(rect(-30,-30,W+60,H+60,0), PAL.navy, {key:'wallN',shadow:false,tear:0,shade:false}); spark(500,1060,96,{rays:7,mood:'focus',key:'hero'}); yearTag('gece'); capStrip('Işık çağı 你好世界 🌙'); }
function shot2() { cut(rect(-30,-30,W+60,H+60,0), PAL.mint, {key:'wallM',shadow:false,tear:0,shade:false}); spark(500,960,110,{rays:8,mood:'happy',key:'hero'}); yearTag('sabah'); capStrip('مرحبا بالعالم ☀️ günaydın'); }`;
    await writePiece(dir,snapshot,scenesJs,"");
    await fixtureTone(dir,seconds);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!;
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(Math.abs(Number(probe.format.duration)-seconds)<1);
    // textCheck's own verdict on mixed-script/RTL text metrics is reported, not asserted: a FAIL here
    // would be a genuine finding about textcheck.mjs's text-measurement assumptions, not a broken test.
    console.log("  [unicode fixture] textCheck:",result.textCheck);
  }finally{await rm(dir,{recursive:true,force:true});}
});

// ---- 4. fully black/blank output: both shots are a single flat fill, nothing else drawn —
// review.mjs's own per-frame contrast scan (<6/255) must catch this. Needs the math style, not
// cut-paper's default: cut-paper's cut() adds paper grain by default, and its STYLE.post() runs an
// extra grain pass after *every* frame regardless of what's drawn (styles/cut-paper/kit.js), so an
// "empty" cut-paper shot is never actually flat — confirmed the hard way (see
// tests/quality-loop.test.ts's end-to-end test comment). The math style defines no STYLE.post, and
// fillAll() is a plain fillRect, so an empty math shot really is flat.
test("a fully blank (flat-color, nothing drawn) render is caught by the mechanical blank-frame check",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"reliability-test-"));
  try{
    const seconds=6;
    const snapshot=fixtureSnapshot(seconds,{style:"math"});
    const scenesJs=`
function shot1() { fillAll('#202020'); }
function shot2() { fillAll('#303030'); }`;
    await writePiece(dir,snapshot,scenesJs,"");
    await fixtureTone(dir,seconds);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"the sandbox itself still succeeds — this is a QUALITY problem, not a build/export failure: "+result.log.slice(-1500));
    const report=buildDeterministicReport(result,dir,seconds);
    assert.ok(report.blankFrames.length>seconds*24*0.5,`expected most of the ~${seconds*24} frames to be flagged flat, got ${report.blankFrames.length}`);
    assert.ok(report.issues.some(i=>i.category==="visual" && i.severity==="blocking"));
  }finally{await rm(dir,{recursive:true,force:true});}
});

// ---- 5. voice-duration-longer-than-planned (and, by the same guard, music/video duration
// mismatches): export.mjs's final mux is `ffmpeg ... -map 0:v:0 -map 1:a:0 ... -shortest`
// (vendor/animate/tools/export.mjs:202) — the output is always clamped to the video's own
// frame-driven duration, whichever audio input (voice or the procedural score) runs long. One
// over-long voice fixture exercises that exact guard; a separate over-long-score fixture would
// exercise the identical mux step for no extra confidence, so it isn't duplicated here.
test("a voice track far longer than the planned duration does not desync or lengthen the final video",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"reliability-test-"));
  try{
    const planned=8,actualVoice=14;
    const snapshot=fixtureSnapshot(planned);
    const scenesJs=`
function shot1(){ cut(rect(-30,-30,W+60,H+60,0), PAL.navy, {key:'bg1'}); spark(500,900,100,{rays:7,mood:'focus',key:'hero'}); }
function shot2(){ cut(rect(-30,-30,W+60,H+60,0), PAL.mint, {key:'bg2'}); spark(500,900,110,{rays:8,mood:'happy',key:'hero'}); }`;
    await writePiece(dir,snapshot,scenesJs,"");
    await fixtureTone(dir,actualVoice); // the audio asset itself runs 6s past the planned 8s
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    const report=buildDeterministicReport(result,dir,planned);
    assert.equal(report.durationDeltaSec==null || report.durationDeltaSec<=1.5,true,`final duration should still track the planned ${planned}s, not the 14s voice asset (delta ${report.durationDeltaSec})`);
    assert.ok(report.actualDurationSec!=null && report.actualDurationSec<10,"the output must not have grown to ~14s");
  }finally{await rm(dir,{recursive:true,force:true});}
});

// ---- 6. render timeout: NOT executed here. runAnimateSandbox's TIMEOUT_MS is 10 minutes
// (lib/production/animate-sandbox.ts:6) before it `docker kill`s the container; genuinely exercising
// that would mean a real test waiting out 10 real minutes (or patching the 10-minute constant, which
// is out of scope). Not safely/practically testable in this harness; verified by reading the code
// instead: the timeout always resolves the promise (code -1) rather than hanging forever, and
// runAnimateSandbox falls back to a clean {ok:false,...,log:"container exited ... without writing
// result.json"} when no result.json appears. Also now backstopped independently inside the
// container itself by the Dockerfile's `timeout --signal=KILL 540` ENTRYPOINT wrapper.

// ---- 7. duplicate job start: exportAnimateJob's claim on the job used to be an unconditional
// `db.renderJob.update(...)` to status:"RUNNING" — not a conditional claim — so two concurrent
// calls for the same job id would both pass the early COMPLETED/CANCELLED guard, both render, and
// both write a generatedVideo row. This was proven here by calling the real, unmodified
// `exportAnimateJob` twice concurrently with every external dependency module-mocked (no Docker, no
// database) and observing sandboxCalls===2 / generatedVideoCount===2.
//
// Fixed in lib/production/animate-render.ts: the RUNNING transition is now an atomic
// `db.renderJob.updateMany({where:{id,status:{in:["QUEUED","FAILED"]}},data:{status:"RUNNING",...}})`,
// and exportAnimateJob returns early whenever `count!==1` — i.e. whenever another call already
// claimed the job. This test now asserts the fixed behavior: only the winning call reaches the
// sandbox and writes a result; the loser returns (not throws) without doing anything. The dedup one
// layer up in workers/render-dispatch.ts ("BullMQ job IDs make dispatch idempotent") still exists
// too, but exportAnimateJob no longer depends on it for correctness.
test("duplicate job start: exportAnimateJob atomically claims the job, so a concurrent second call is a no-op",async()=>{
  const store=new Map<string,Record<string,unknown>>();
  store.set("job1",{id:"job1",projectId:"p1",status:"QUEUED",outputFormat:{
    engine:"ANIMATE",style:"cut-paper",music:false,musicGenre:"cinematic-ambient",captions:false,videoCategory:"documentary",audioFile:"fixture.mp3",durationSec:8,topic:"race fixture",
    shots:[{key:"shot1",title:"a",narrationPassage:"x",visualDescription:"x",environment:"x",cameraAngle:"x",cameraMovement:"x",lighting:"x",t0:0,t1:4},
           {key:"shot2",title:"b",narrationPassage:"x",visualDescription:"x",environment:"x",cameraAngle:"x",cameraMovement:"x",lighting:"x",t0:4,t1:8}],
    narration:[],
  }});
  let generatedVideoCount=0,sandboxCalls=0;
  function statusMatches(current:string,want:string|{in:string[]}){
    return typeof want==="string"?current===want:want.in.includes(current);
  }
  const fakeDb={
    renderJob:{
      findUniqueOrThrow:async({where:{id}}:{where:{id:string}})=>{const r=store.get(id);if(!r)throw new Error("not found");return {...r};},
      update:async({where:{id},data}:{where:{id:string};data:Record<string,unknown>})=>{const r=store.get(id)!;Object.assign(r,data);return {...r};},
      updateMany:async({where,data}:{where:{id:string;status:string|{in:string[]}};data:Record<string,unknown>})=>{
        const r=store.get(where.id);
        if(r && statusMatches(r.status as string,where.status)){Object.assign(r,data);return {count:1};}
        return {count:0};
      },
    },
    generatedVideo:{create:async({data}:{data:Record<string,unknown>})=>{generatedVideoCount++;return {...data,id:"gv"+generatedVideoCount};}},
    project:{update:async({data}:{data:unknown})=>data},
    activityLog:{create:async({data}:{data:unknown})=>data},
    $transaction:async(ops:Promise<unknown>[])=>Promise.all(ops),
  };
  mock.module("@/lib/db",{namedExports:{db:fakeDb}});
  mock.module("../lib/production/storage",{namedExports:{
    readMedia:async()=>Buffer.from("fake mp3 bytes"),storeVideo:async()=>{},removeMedia:async()=>{},
  }});
  mock.module("../lib/production/mp4",{namedExports:{inspectMp4:()=>({width:1080,height:1920,duration:8})}});
  mock.module("../lib/production/animate-scene",{namedExports:{
    generateScenesJs:async()=>({value:{scenesJs:"function shot1(){} function shot2(){}"},model:"mock"}),
    regenerateScenesJs:async()=>{throw new Error("not exercised by this fixture: repairNote is always undefined on attempt 1");},
    extractFailingShotKeys:()=>[],
  }});
  mock.module("../lib/production/animate-score",{namedExports:{
    generateScoreJs:async()=>({value:{scoreJs:""},model:"mock"}),
  }});
  mock.module("../lib/production/animate-sandbox",{namedExports:{
    runAnimateSandbox:async(hostDir:string)=>{
      sandboxCalls++;
      await new Promise(r=>setTimeout(r,20)); // widen the race window past both calls' claim attempt
      await mkdir(path.join(hostDir,"renders"),{recursive:true});
      await writeFile(path.join(hostDir,"renders","final.mp4"),"fake video bytes");
      return {ok:true,stage:"done",textCheck:"PASS",ffprobe:{format:{duration:"8.0"}},video:"renders/final.mp4",
        build:{exit:0,out:""},export:{exit:0,out:""},review:{exit:0,out:""},log:""};
    },
  }});
  const {exportAnimateJob}=await import("../lib/production/animate-render");
  const results=await Promise.allSettled([exportAnimateJob("job1","p1"),exportAnimateJob("job1","p1")]);
  assert.ok(results.every(r=>r.status==="fulfilled"),"neither call should throw — the loser's atomic claim just returns early");
  assert.equal(sandboxCalls,1,"FIXED: only the call that won the atomic claim reaches the sandbox");
  assert.equal(generatedVideoCount,1,"FIXED: only one generatedVideo row is written for the same job id");
});
