// Tests for the quality-loop harness (lib/production/quality-loop.ts).
// Two kinds of test here:
//  - orchestration tests (no Docker): a fake `runSandbox` stands in for the real one so the
//    GENERATE->RENDER->INSPECT->CRITIQUE->REVISE->VALIDATE control flow is proven on every run.
//  - one real end-to-end test: the actual Docker sandbox, a deliberately blank first fixture,
//    and a hand-written "fixed" second fixture — proving the loop really iterates, not just the
//    types around it. Skipped (not failed) when Docker/the sandbox image isn't available, same
//    convention as tests/animate-render.test.ts.
import assert from "node:assert/strict";
import {test} from "node:test";
import {execFile,execFileSync} from "node:child_process";
import {mkdtemp,mkdir,rm} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  buildDeterministicReport,technicalIntegrityScore,aggregateScore,unimplementedVisionCritique,runQualityLoop,
  RUBRIC_MAX,
  type SubjectiveScores,type VisionCritiqueResult,type ReviseFn,
} from "../lib/production/quality-loop";
import {ANIMATE_SANDBOX_IMAGE} from "../lib/production/animate-sandbox";
import type {AnimateSnapshot} from "../lib/production/animate-snapshot";
import type {SandboxResult} from "../lib/production/animate-sandbox";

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

function fixtureSnapshot(seconds:number,style:AnimateSnapshot["style"]="cut-paper"):AnimateSnapshot{
  const half=seconds/2;
  return {
    engine:"ANIMATE",style,music:false,musicGenre:"cinematic-ambient",captions:false,videoCategory:"documentary",
    audioFile:"fixture.mp3",durationSec:seconds,topic:"Quality-loop fixture (not AI-generated)",
    shots:[
      {key:"shot1",title:"Night",narrationPassage:"test",visualDescription:"a navy night wall",environment:"night",cameraAngle:"wide",cameraMovement:"none",lighting:"cool",t0:0,t1:half,characterRequirements:[]},
      {key:"shot2",title:"Morning",narrationPassage:"test",visualDescription:"a mint morning wall with a sun",environment:"morning",cameraAngle:"wide",cameraMovement:"none",lighting:"warm",t0:half,t1:seconds,characterRequirements:[]},
    ],
    narration:[],
  };
}

// NOT a real visual judgment — fixed numbers so orchestration/aggregation tests are deterministic.
// source:"stub" makes this unmistakable in any report derived from a QualityScore.
function fixtureStubVisionScores():SubjectiveScores{
  return {visualDesign:18,animationQuality:18,conceptFidelity:13,styleAuthenticity:9,composition:9,storytelling:9,audioSync:9}; // sums to 85
}
function stubVisionResult(overrides:Partial<VisionCritiqueResult> = {}):VisionCritiqueResult{
  return {scores:fixtureStubVisionScores(),issues:[],notes:"stub fixture, not a real judgment",source:"stub",...overrides};
}

function canned(partial:Partial<SandboxResult>):SandboxResult{
  return {ok:true,stage:"done",textCheck:"PASS",ffprobe:{format:{duration:"10.0"}},video:"renders/final.mp4",
    build:{exit:0,out:""},export:{exit:0,out:""},review:{exit:0,out:"FLAT FRAMES (contrast < 6/255): none\n"},log:"",...partial};
}

test("buildDeterministicReport parses review.mjs's real output format",()=>{
  const out=[
    "FLAT FRAMES (contrast < 6/255): 12, 13, 48",
    "LOOP: diff(last=239, first=0) = 1.23; typical consecutive diff in the first 40 frames = 4.56 (info: ...)",
    "dead beats: WARN (2 stretches over 3.0s)",
    "PHONE SHEET: review/phone.jpg (one frame a second at 360px wide — read every caption at this size)",
  ].join("\n");
  const sandbox=canned({textCheck:"FAIL",review:{exit:1,out}});
  const report=buildDeterministicReport(sandbox,"/host/dir",10);
  assert.deepEqual(report.blankFrames,[12,13,48]);
  assert.equal(report.deadBeats?.status,"WARN"); assert.equal(report.deadBeats?.count,2);
  assert.equal(report.loop?.lastFirstDiff,1.23); assert.equal(report.loop?.typicalDiff,4.56);
  assert.equal(report.phoneSheetPath,path.join("/host/dir","review/phone.jpg"));
  assert.ok(report.issues.some(i=>i.category==="technical" && /textcheck failed/.test(i.note)));
  assert.ok(report.issues.some(i=>i.category==="visual" && /3 flat\/blank frame/.test(i.note)));
  assert.ok(report.issues.some(i=>i.category==="pacing" && i.severity==="warning"));
});

test("buildDeterministicReport: clean render has no blank frames and no blocking issues",()=>{
  const sandbox=canned({review:{exit:0,out:"FLAT FRAMES (contrast < 6/255): none\ndead beats: PASS (0 stretches over 3.0s)\n"}});
  const report=buildDeterministicReport(sandbox,"/host/dir",10);
  assert.deepEqual(report.blankFrames,[]);
  assert.equal(report.deadBeats?.status,"PASS");
  assert.equal(report.issues.filter(i=>i.severity==="blocking").length,0);
});

test("buildDeterministicReport flags a duration mismatch and a missing ffprobe read",()=>{
  const mismatched=buildDeterministicReport(canned({ffprobe:{format:{duration:"14.0"}}}),"/d",10);
  assert.ok(mismatched.issues.some(i=>/differs from the requested/.test(i.note)));
  const noProbe=buildDeterministicReport(canned({ffprobe:null}),"/d",10);
  assert.ok(noProbe.issues.some(i=>/ffprobe could not read/.test(i.note)));
});

test("technicalIntegrityScore: full marks only when every mechanical check is clean",()=>{
  const clean=buildDeterministicReport(canned({}),"/d",10);
  assert.equal(technicalIntegrityScore(clean),RUBRIC_MAX.technicalIntegrity);
  const broken=buildDeterministicReport(canned({ffprobe:null,textCheck:"FAIL"}),"/d",10);
  assert.equal(technicalIntegrityScore(broken),Math.max(0,RUBRIC_MAX.technicalIntegrity-3-1));
});

test("aggregateScore sums all 8 rubric categories to a 100-point max and gates on blocking issues",()=>{
  const clean=buildDeterministicReport(canned({}),"/d",10);
  const perfectVision=stubVisionResult({scores:{visualDesign:20,animationQuality:20,conceptFidelity:15,styleAuthenticity:10,composition:10,storytelling:10,audioSync:10}});
  const perfect=aggregateScore(clean,perfectVision);
  assert.equal(perfect.total,100); assert.equal(perfect.passed,true); assert.equal(perfect.visionSource,"stub");

  const lowVision=stubVisionResult({scores:{visualDesign:5,animationQuality:5,conceptFidelity:5,styleAuthenticity:5,composition:5,storytelling:5,audioSync:5}});
  assert.equal(aggregateScore(clean,lowVision).passed,false,"35+5=40 is well under the 90 threshold");

  const brokenButPraised=buildDeterministicReport(canned({textCheck:"FAIL"}),"/d",10);
  assert.equal(aggregateScore(brokenButPraised,perfectVision).passed,false,"a blocking technical issue must fail the gate regardless of score");
});

test("unimplementedVisionCritique never fabricates a score — it throws, clearly",async()=>{
  const hook=unimplementedVisionCritique();
  await assert.rejects(hook({contactSheetPath:"x",topic:"t",style:"cut-paper",durationSec:10,deterministic:buildDeterministicReport(canned({}),"/d",10)}),/paid|vision-capable/i);
});

test("runQualityLoop (fake sandbox): a blocking deterministic issue is revised, then the next attempt passes",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"qloop-test-"));
  try{
    let call=0;
    const sandboxes=[
      canned({textCheck:"FAIL",review:{exit:1,out:"text: FAIL (1 cut-off/overlap, 0 in the safe zone)\nFLAT FRAMES (contrast < 6/255): none\n"}}),
      canned({}),
    ];
    const revised:{issues:string[]}[]=[];
    const revise:ReviseFn=async({issues})=>{revised.push({issues:issues.map(i=>i.note)});return {scenesJs:"function shot1(){} function shot2(){}",scoreJs:""};};
    const result=await runQualityLoop({
      hostDir:dir,snapshot:fixtureSnapshot(10),initial:{scenesJs:"function shot1(){} function shot2(){}",scoreJs:""},
      revise,visionCritique:async()=>stubVisionResult(),
      runSandbox:async()=>sandboxes[call++],
    });
    assert.equal(call,2,"sandbox should run once per attempt");
    assert.equal(result.attempts.length,2);
    assert.equal(result.attempts[0].score,null,"vision/score must be skipped once a blocking deterministic issue is found");
    assert.equal(result.attempts[1].score?.passed,true);
    assert.equal(result.passed,true);
    assert.equal(revised.length,1,"revise should run exactly once, between the two attempts");
    assert.ok(revised[0].issues.some(n=>/textcheck failed/.test(n)));
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("runQualityLoop (fake sandbox): exhausts maxAttempts and honestly reports passed:false",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"qloop-test-"));
  try{
    let sandboxCalls=0,reviseCalls=0;
    const result=await runQualityLoop({
      hostDir:dir,snapshot:fixtureSnapshot(10),initial:{scenesJs:"function shot1(){} function shot2(){}",scoreJs:""},
      maxAttempts:2,
      revise:async()=>{reviseCalls++;return {scenesJs:"function shot1(){} function shot2(){}",scoreJs:""};},
      visionCritique:async()=>stubVisionResult({scores:{visualDesign:2,animationQuality:2,conceptFidelity:2,styleAuthenticity:2,composition:2,storytelling:2,audioSync:2}}),
      runSandbox:async()=>{sandboxCalls++;return canned({});},
    });
    assert.equal(sandboxCalls,2); assert.equal(reviseCalls,1);
    assert.equal(result.attempts.length,2);
    assert.equal(result.passed,false);
    assert.equal(result.finalAttempt.score?.passed,false);
  }finally{await rm(dir,{recursive:true,force:true});}
});

// ---- real end-to-end: proves REVISE actually works, through the real Docker sandbox ----
// shot1 is deliberately a single flat fill and nothing else. Style matters here: cut-paper's own
// cut() adds paper grain by default (styles/cut-paper/kit.js's grainIn, plus a STYLE.post() grain
// pass the renderer runs after *every* frame regardless of what a shot draws) — an empty cut-paper
// shot was tried first and never measured as flat enough to trip review.mjs's contrast scan. The
// math style defines no STYLE.post and fillAll() is a plain fillRect, so an empty math shot really
// is flat. The "fixed" fixture is the real, already-verified math fixture from
// tests/animate-render.test.ts's mathScenesJs, split so only shot1 changes between attempts.
const blankShot1=`
function shot1() { fillAll(MC.bg); }
function shot2() { fillAll(MC.bg); mathTag('tracking the curve'); const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 }); graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5 }); piHero(860, 1700, 1, { mood: 'wow' }); }
`;
const fixedShot1=`
function shot1() { fillAll(MC.bg); mathTag('parabola'); const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 }); graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5, area: 0.18 }); piHero(860, 1700, 1, { mood: 'happy' }); }
function shot2() { fillAll(MC.bg); mathTag('tracking the curve'); const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 }); graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5 }); piHero(860, 1700, 1, { mood: 'wow' }); }
`;

test("quality loop end-to-end: a blank first shot is mechanically caught and revised into a passing render",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"qloop-e2e-"));
  try{
    const snapshot=fixtureSnapshot(8,"math");
    await fixtureTone(dir,8);
    const flaggedIssues:string[]=[];
    const revise:ReviseFn=async({issues})=>{issues.forEach(i=>flaggedIssues.push(i.note));return {scenesJs:fixedShot1,scoreJs:""};};
    const result=await runQualityLoop({
      hostDir:dir,snapshot,initial:{scenesJs:blankShot1,scoreJs:""},
      revise,visionCritique:async()=>stubVisionResult(),
    });
    assert.equal(result.attempts.length,2,"the blank shot should force exactly one revision");
    assert.equal(result.attempts[0].sandbox.ok,true,"the sandbox itself still succeeds — review.mjs flags a QUALITY problem, not a build failure");
    assert.ok(result.attempts[0].deterministic?.blankFrames.length,"review.mjs's flat-frame scan should have caught shot1");
    assert.ok(flaggedIssues.some(n=>/flat\/blank frame/.test(n)));
    assert.equal(result.attempts[1].deterministic?.blankFrames.length,0,"the fixed shot1 should no longer be flat");
    assert.equal(result.passed,true);
    assert.ok(result.finalAttempt.deterministic?.phoneSheetPath,"the real contact sheet from review.mjs should be addressable on disk");
  }finally{await rm(dir,{recursive:true,force:true});}
});
