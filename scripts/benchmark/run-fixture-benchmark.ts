// Runs a couple of hand-written fixture "concepts" through the real quality loop
// (lib/production/quality-loop.ts) end to end: real Docker sandbox render, real review.mjs contact
// sheet, mechanical CRITIQUE, and (for the self-heal concept) a real REVISE iteration. Saves each
// run's contact sheet and a JSON/Markdown summary under .agent/benchmark-runs/<runId>/.
//
// This is NOT the owner's real 20-concept AI-generated benchmark suite: every scenesJs below is
// hand-written against the real cut-paper kit, the same fixture technique tests/animate-render.test.ts
// uses, and the subjective rubric scores come from a local stub (source:"stub"), never a real model
// call. Wiring a real vision-model call in is a one-line change — see unimplementedVisionCritique in
// lib/production/quality-loop.ts — gated on the paid-call approval the project owner has deferred.
//
// usage: npx tsx scripts/benchmark/run-fixture-benchmark.ts
import {execFile,execFileSync} from "node:child_process";
import {mkdtemp,mkdir,rm,writeFile,copyFile} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {runQualityLoop,type ReviseFn,type VisionCritiqueHook,type GeneratedPiece} from "../../lib/production/quality-loop";
import {ANIMATE_SANDBOX_IMAGE} from "../../lib/production/animate-sandbox";
import type {AnimateSnapshot} from "../../lib/production/animate-snapshot";

function dockerAvailable(){
  try{execFileSync("docker",["image","inspect",ANIMATE_SANDBOX_IMAGE],{stdio:"ignore"});return true;}catch{return false;}
}

async function fixtureTone(dir:string,seconds:number){
  await mkdir(path.join(dir,"voice"),{recursive:true});
  await new Promise<void>((resolve,reject)=>{
    execFile("docker",["run","--rm","--network","none","-v",dir+":/work:rw","--entrypoint","ffmpeg",ANIMATE_SANDBOX_IMAGE,
      "-y","-hide_banner","-loglevel","error","-f","lavfi","-i",`sine=frequency=440:duration=${seconds}`,"-q:a","2","/work/voice/voice.mp3"],
      err=>err?reject(err):resolve());
  });
}

function fixtureSnapshot(topic:string,seconds:number,style:AnimateSnapshot["style"]="cut-paper"):AnimateSnapshot{
  const half=seconds/2;
  return {
    engine:"ANIMATE",style,music:false,musicGenre:"cinematic-ambient",captions:false,videoCategory:"documentary",audioFile:"fixture.mp3",durationSec:seconds,topic,
    shots:[
      {key:"shot1",title:"a",narrationPassage:"x",visualDescription:"x",environment:"night",cameraAngle:"x",cameraMovement:"x",lighting:"cool",t0:0,t1:half,characterRequirements:[]},
      {key:"shot2",title:"b",narrationPassage:"x",visualDescription:"x",environment:"morning",cameraAngle:"x",cameraMovement:"x",lighting:"warm",t0:half,t1:seconds,characterRequirements:[]},
    ],
    narration:[],
  };
}

// NOT a real visual judgment — a fixed, clearly-labeled stand-in for the vision-model call this
// build never makes. See lib/production/quality-loop.ts's VisionCritiqueHook / unimplementedVisionCritique.
const stubVisionCritique:VisionCritiqueHook=async()=>({
  scores:{visualDesign:18,animationQuality:18,conceptFidelity:13,styleAuthenticity:9,composition:9,storytelling:9,audioSync:9},
  issues:[],notes:"STUB: fixed numbers for this benchmark run, not a real model judgment.",source:"stub",
});

const cleanScenesJs=`
function shot1() { cut(rect(-30, -30, W + 60, H + 60, 0), PAL.navy, { key: 'wallN', shadow: false, tear: 0, shade: false }); cut(ellipsePts(780, 420, 40, 40, 0, 30), '#f6ecc8', { key: 'moon' }); spark(500, 1060, 96, { rays: 7, mood: 'focus', key: 'hero' }); yearTag('night'); capStrip('benchmark: clean fixture'); }
function shot2() { cut(rect(-30, -30, W + 60, H + 60, 0), PAL.mint, { key: 'wallM', shadow: false, tear: 0, shade: false }); spark(500, 960, 110, { rays: 8, mood: 'happy', key: 'hero' }); yearTag('morning'); capStrip('build -> export -> review, for real'); }
`;
// math, not cut-paper: cut-paper's cut() adds paper grain by default, plus a STYLE.post() grain
// pass the renderer runs after every frame regardless of what's drawn, so an "empty" cut-paper shot
// is never actually flat (confirmed the hard way — see tests/quality-loop.test.ts's end-to-end
// test comment). math has no STYLE.post and fillAll() is a plain fillRect, so an empty shot is flat.
const blankShot1=`
function shot1() { fillAll(MC.bg); }
function shot2() { fillAll(MC.bg); mathTag('tracking the curve'); const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 }); graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5 }); piHero(860, 1700, 1, { mood: 'wow' }); }
`;
const fixedShot1=`
function shot1() { fillAll(MC.bg); mathTag('parabola'); const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 }); graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5, area: 0.18 }); piHero(860, 1700, 1, { mood: 'happy' }); }
function shot2() { fillAll(MC.bg); mathTag('tracking the curve'); const A = axes2({ at: [540, 1400], x: [-3, 3], y: [-1, 5], u: 110, p: 1, step: 1, labels: 30 }); graphM(A, (x) => x * x, -2.2, 2.2, 1, { c: MC.blue, w: 5 }); piHero(860, 1700, 1, { mood: 'wow' }); }
`;

interface Concept{name:string;seconds:number;style:AnimateSnapshot["style"];initial:GeneratedPiece;revise:ReviseFn;}
const CONCEPTS:Concept[]=[
  {name:"cut-paper-clean",seconds:8,style:"cut-paper",initial:{scenesJs:cleanScenesJs,scoreJs:""},
    revise:async()=>{throw new Error("cut-paper-clean is expected to pass on attempt 1; revise should never run");}},
  {name:"math-selfheal",seconds:8,style:"math",initial:{scenesJs:blankShot1,scoreJs:""},
    revise:async()=>({scenesJs:fixedShot1,scoreJs:""})},
];

async function runConcept(concept:Concept,outDir:string){
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-benchmark-"));
  try{
    await fixtureTone(dir,concept.seconds);
    const snapshot=fixtureSnapshot(`Benchmark fixture: ${concept.name} (not AI-generated)`,concept.seconds,concept.style);
    const result=await runQualityLoop({hostDir:dir,snapshot,initial:concept.initial,revise:concept.revise,visionCritique:stubVisionCritique});
    await mkdir(outDir,{recursive:true});
    const phoneSheet=result.finalAttempt.deterministic?.phoneSheetPath;
    if(phoneSheet)await copyFile(phoneSheet,path.join(outDir,"phone.jpg")).catch(()=>{});
    const summary={
      concept:concept.name,attempts:result.attempts.length,passed:result.passed,
      perAttempt:result.attempts.map(a=>({
        attempt:a.attempt,sandboxOk:a.sandbox.ok,textCheck:a.deterministic?.textCheck??null,
        blankFrames:a.deterministic?.blankFrames.length??null,
        blockingIssues:a.deterministic?.issues.filter(i=>i.severity==="blocking").map(i=>i.note)??[],
        score:a.score,
      })),
    };
    await writeFile(path.join(outDir,"summary.json"),JSON.stringify(summary,null,2));
    return summary;
  }finally{await rm(dir,{recursive:true,force:true});}
}

async function main(){
  if(!dockerAvailable()){
    console.log(`SKIPPED: Docker or the ${ANIMATE_SANDBOX_IMAGE} sandbox image isn't available here. `+
      "This benchmark needs the real sandbox (lib/production/animate-sandbox.ts) and makes no paid API calls, "+
      "so there's nothing useful to fall back to — run it again once Docker is up.");
    return;
  }
  const runId=new Date().toISOString().replace(/[:.]/g,"-");
  const rootOut=path.join(process.cwd(),".agent","benchmark-runs",runId);
  const results:Array<Awaited<ReturnType<typeof runConcept>>>=[];
  for(const concept of CONCEPTS){
    console.log(`\n=== ${concept.name} ===`);
    const summary=await runConcept(concept,path.join(rootOut,concept.name));
    results.push(summary);
    console.log(`attempts: ${summary.attempts}, passed: ${summary.passed}`);
    for(const a of summary.perAttempt)console.log(`  attempt ${a.attempt}: sandboxOk=${a.sandboxOk} textCheck=${a.textCheck} blankFrames=${a.blankFrames} score=${a.score?.total??"n/a (blocked before scoring)"} blocking=[${a.blockingIssues.join("; ")}]`);
  }
  const md=[
    "# Fixture quality-loop benchmark run",
    "",
    "Fixture/mock content only — hand-written scenesJs against the real cut-paper kit, run through the",
    "real Docker sandbox. Subjective rubric scores are a stub (source:\"stub\"), not a real vision-model",
    "judgment: this is NOT the owner's real 20-concept AI-generated benchmark suite.",
    "",
    ...results.map(r=>`## ${r.concept}\n- attempts: ${r.attempts}\n- passed: ${r.passed}\n- contact sheet: ${r.concept}/phone.jpg\n- details: ${r.concept}/summary.json`),
  ].join("\n");
  await writeFile(path.join(rootOut,"summary.md"),md);
  console.log(`\nsaved contact sheets + summaries under ${rootOut}`);
}

main().catch(e=>{console.error(e);process.exitCode=1;});
