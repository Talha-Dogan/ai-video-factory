// Self-improving quality loop: GENERATE (caller-supplied) -> RENDER (real Docker sandbox) ->
// INSPECT (review.mjs's own contact sheet + console output, already produced by a normal sandbox
// run) -> CRITIQUE (mechanical checks here; a vision-model call behind a hook this build never
// calls for real) -> REVISE (caller-supplied) -> RENDER AGAIN -> VALIDATE (score vs. threshold).
//
// Honesty by construction: the only numbers this file invents itself are deterministic (ffprobe,
// review.mjs's text/flat-frame/dead-beat lines). Every subjective rubric score comes from
// `VisionCritiqueHook`, which this build never implements for real — see `unimplementedVisionCritique`.
import path from "node:path";
import {runAnimateSandbox,type SandboxResult} from "./animate-sandbox";
import {writePiece} from "./animate-piece";
import type {AnimateSnapshot} from "./animate-snapshot";

// ---- the 100-point rubric (owner's brief) ----
export interface RubricBreakdown {
  visualDesign:number; animationQuality:number; conceptFidelity:number; styleAuthenticity:number;
  composition:number; storytelling:number; audioSync:number; technicalIntegrity:number;
}
export const RUBRIC_MAX:RubricBreakdown={
  visualDesign:20,animationQuality:20,conceptFidelity:15,styleAuthenticity:10,
  composition:10,storytelling:10,audioSync:10,technicalIntegrity:5,
};
export const DEFAULT_QUALITY_THRESHOLD=90;

export type SubjectiveRubricKey=Exclude<keyof RubricBreakdown,"technicalIntegrity">;
export type SubjectiveScores=Record<SubjectiveRubricKey,number>;

export interface CritiqueIssue{category:string;severity:"blocking"|"warning";note:string;}

// ---- INSPECT + mechanical CRITIQUE: parsed straight from review.mjs's own output, not reinvented ----
export interface DeterministicReport{
  textCheck:"PASS"|"FAIL"|"UNKNOWN";
  ffprobeOk:boolean;
  actualDurationSec:number|null;
  durationDeltaSec:number|null;
  blankFrames:number[];
  deadBeats:{status:"PASS"|"WARN";count:number}|null;
  loop:{lastFirstDiff:number;typicalDiff:number}|null;
  phoneSheetPath:string|null; // absolute path to review/phone.jpg (1fps contact sheet), if the review stage ran
  issues:CritiqueIssue[];
}

export function buildDeterministicReport(sandbox:SandboxResult,hostDir:string,expectedDurationSec:number):DeterministicReport{
  const out=sandbox.review?.out ?? "";
  const flat=/^FLAT FRAMES \(contrast < 6\/255\): (.+)$/m.exec(out);
  const blankFrames=flat && flat[1]!=="none" ? flat[1].split(",").map(s=>Number(s.trim())).filter(Number.isFinite) : [];
  const dead=/^dead beats: (PASS|WARN) \((\d+) stretch/m.exec(out);
  const loop=/^LOOP: diff\(last=\d+, first=0\) = ([\d.]+); typical consecutive diff in the first \d+ frames = ([\d.]+)/m.exec(out);
  const phone=/^PHONE SHEET: (\S+)/m.exec(out);
  const ffprobe=sandbox.ffprobe as {format?:{duration?:string}}|null;
  const actualDurationSec=ffprobe?.format?.duration!=null?Number(ffprobe.format.duration):null;
  const durationDeltaSec=actualDurationSec!=null?Math.abs(actualDurationSec-expectedDurationSec):null;
  const ffprobeOk=!!sandbox.ffprobe;
  const textCheck=(sandbox.textCheck as "PASS"|"FAIL"|null)??"UNKNOWN";

  const issues:CritiqueIssue[]=[];
  if(textCheck==="FAIL")issues.push({category:"technical",severity:"blocking",note:"textcheck failed: on-screen text is cut off by the frame or overlaps other text (see review.mjs TEXT section)"});
  if(blankFrames.length>0)issues.push({category:"visual",severity:"blocking",note:`${blankFrames.length} flat/blank frame(s) (contrast < 6/255) at frame(s) ${blankFrames.slice(0,10).join(", ")}${blankFrames.length>10?"…":""}`});
  if(!ffprobeOk)issues.push({category:"technical",severity:"blocking",note:"ffprobe could not read the rendered file"});
  if(durationDeltaSec!=null && durationDeltaSec>1.5)issues.push({category:"technical",severity:"blocking",note:`rendered duration ${actualDurationSec!.toFixed(2)}s differs from the requested ${expectedDurationSec}s by ${durationDeltaSec.toFixed(2)}s`});
  if(dead?.[1]==="WARN")issues.push({category:"pacing",severity:"warning",note:`${dead[2]} dead-beat stretch(es) with no visible change on screen`});

  return {
    textCheck,ffprobeOk,actualDurationSec,durationDeltaSec,blankFrames,
    deadBeats:dead?{status:dead[1] as "PASS"|"WARN",count:Number(dead[2])}:null,
    loop:loop?{lastFirstDiff:Number(loop[1]),typicalDiff:Number(loop[2])}:null,
    phoneSheetPath:phone?path.join(hostDir,phone[1]):null,
    issues,
  };
}

// ---- the one deterministic rubric category: everything else needs real visual judgment ----
export function technicalIntegrityScore(report:DeterministicReport):number{
  let score=RUBRIC_MAX.technicalIntegrity;
  if(!report.ffprobeOk)score-=3;
  if(report.textCheck==="FAIL")score-=1;
  if(report.blankFrames.length>0)score-=1;
  if(report.durationDeltaSec!=null && report.durationDeltaSec>1.5)score-=1;
  return Math.max(0,score);
}

// ---- CRITIQUE's subjective half: a vision-capable model call this build never makes for real ----
export interface VisionCritiqueInput{
  contactSheetPath:string; topic:string; style:string; durationSec:number; deterministic:DeterministicReport;
}
export interface VisionCritiqueResult{
  scores:SubjectiveScores; issues:CritiqueIssue[]; notes:string; source:"stub"|"real-vision-model";
}
export type VisionCritiqueHook=(input:VisionCritiqueInput)=>Promise<VisionCritiqueResult>;

// The real implementation is a one-line change: call a vision-capable model with `input.contactSheetPath`
// (review/phone.jpg, one frame/sec) and `input.deterministic` (so the model focuses on what it can't
// already see mechanically), parse its reply into `scores`/`issues`/`notes`, and set source:"real-vision-model".
// Wiring that in needs a paid API call, gated on the same approval the project owner has already deferred —
// so this build's harness tests inject their own clearly-labeled stub instead of calling this.
export function unimplementedVisionCritique():VisionCritiqueHook{
  return async()=>{
    throw new Error("Vision-model critique is not wired in this build (needs a paid, vision-capable model call "+
      "gated on owner approval). See the VisionCritiqueHook type and unimplementedVisionCritique in "+
      "lib/production/quality-loop.ts, and .agent/QUALITY_LOOP_REPORT.md.");
  };
}

export interface QualityScore{breakdown:RubricBreakdown;total:number;passed:boolean;visionSource:"stub"|"real-vision-model";}

export function aggregateScore(deterministic:DeterministicReport,vision:VisionCritiqueResult,threshold=DEFAULT_QUALITY_THRESHOLD):QualityScore{
  const clamp=(n:number,max:number)=>Math.max(0,Math.min(max,n));
  const breakdown:RubricBreakdown={
    technicalIntegrity:technicalIntegrityScore(deterministic),
    visualDesign:clamp(vision.scores.visualDesign,RUBRIC_MAX.visualDesign),
    animationQuality:clamp(vision.scores.animationQuality,RUBRIC_MAX.animationQuality),
    conceptFidelity:clamp(vision.scores.conceptFidelity,RUBRIC_MAX.conceptFidelity),
    styleAuthenticity:clamp(vision.scores.styleAuthenticity,RUBRIC_MAX.styleAuthenticity),
    composition:clamp(vision.scores.composition,RUBRIC_MAX.composition),
    storytelling:clamp(vision.scores.storytelling,RUBRIC_MAX.storytelling),
    audioSync:clamp(vision.scores.audioSync,RUBRIC_MAX.audioSync),
  };
  const total=Object.values(breakdown).reduce((a,b)=>a+b,0);
  const blocking=deterministic.issues.some(i=>i.severity==="blocking");
  return {breakdown,total,passed:!blocking && total>=threshold,visionSource:vision.source};
}

// ---- GENERATE/REVISE: fixtures stand in for an LLM everywhere this harness is exercised ----
export interface GeneratedPiece{scenesJs:string;scoreJs:string;}
export interface RenderAttempt{
  attempt:number; piece:GeneratedPiece; sandbox:SandboxResult;
  deterministic:DeterministicReport|null; vision:VisionCritiqueResult|null; score:QualityScore|null;
}
export type ReviseFn=(ctx:{previous:RenderAttempt;issues:CritiqueIssue[]})=>Promise<GeneratedPiece>;

export interface QualityLoopOptions{
  hostDir:string; snapshot:AnimateSnapshot; initial:GeneratedPiece;
  revise:ReviseFn; visionCritique:VisionCritiqueHook;
  maxAttempts?:number; threshold?:number;
  /** DI seam for orchestration-only tests that must not need Docker. Production and real-render tests leave this unset. */
  runSandbox?:(hostDir:string)=>Promise<SandboxResult>;
}
export interface QualityLoopResult{attempts:RenderAttempt[];passed:boolean;finalAttempt:RenderAttempt;}

export async function runQualityLoop(opts:QualityLoopOptions):Promise<QualityLoopResult>{
  const maxAttempts=opts.maxAttempts??3;
  const threshold=opts.threshold??DEFAULT_QUALITY_THRESHOLD;
  const runSandbox=opts.runSandbox??runAnimateSandbox;
  const attempts:RenderAttempt[]=[];
  let piece=opts.initial;
  let record!:RenderAttempt;
  for(let attempt=1;attempt<=maxAttempts;attempt++){
    await writePiece(opts.hostDir,opts.snapshot,piece.scenesJs,piece.scoreJs);
    const sandbox=await runSandbox(opts.hostDir);
    let deterministic:DeterministicReport|null=null, vision:VisionCritiqueResult|null=null, score:QualityScore|null=null;
    if(sandbox.ok){
      deterministic=buildDeterministicReport(sandbox,opts.hostDir,opts.snapshot.durationSec);
      if(!deterministic.issues.some(i=>i.severity==="blocking")){
        vision=await opts.visionCritique({
          contactSheetPath:deterministic.phoneSheetPath??"",topic:opts.snapshot.topic,
          style:opts.snapshot.style,durationSec:opts.snapshot.durationSec,deterministic,
        });
        score=aggregateScore(deterministic,vision,threshold);
      }
    }
    record={attempt,piece,sandbox,deterministic,vision,score};
    attempts.push(record);
    if(record.score?.passed || attempt===maxAttempts)break;
    const blockingIssues=deterministic?.issues.filter(i=>i.severity==="blocking")
      ?? [{category:"sandbox",severity:"blocking" as const,note:`sandbox run did not produce a usable render (stage: ${sandbox.stage})`}];
    piece=await opts.revise({previous:record,issues:[...blockingIssues,...(vision?.issues??[])]});
  }
  return {attempts,passed:record.score?.passed??false,finalAttempt:record};
}
