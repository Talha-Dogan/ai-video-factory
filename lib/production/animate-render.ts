import path from "node:path";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import os from "node:os";
import {db} from "@/lib/db";
import {readMedia,removeMedia,storeVideo} from "./storage";
import {inspectMp4} from "./mp4";
import {animateSnapshot,type AnimateSnapshot} from "./animate-snapshot";
import {generateScenesJs,regenerateScenesJs,extractFailingShotKeys} from "./animate-scene";
import {generateScoreJs} from "./animate-score";
import {writePiece} from "./animate-piece";
import {runAnimateSandbox} from "./animate-sandbox";
import {reviewRenderFrames} from "./animate-quality";

const ANIMATE_ENGINE_VERSION="7e5eb56"; // vendor/animate/VERSION.md pinned commit
const MAX_ATTEMPTS=3;

// On a retry, regenerate only the shot(s) the failure actually names (via the Scene Engine's
// dependency-aware partial regeneration) instead of the whole piece — cheaper and it can't regress
// an already-working shot. Falls back to the existing full regeneration whenever that isn't
// possible (first attempt, no shot identified, or the partial call itself fails), so this is a pure
// optimization: the loop never behaves worse than a full regeneration on every attempt.
async function nextScenes(projectId:string,snapshot:AnimateSnapshot,repairNote:string|undefined,previousScenesJs:string|undefined){
  const failingShots=previousScenesJs && repairNote ? extractFailingShotKeys(repairNote,snapshot.shots.map(s=>s.key)) : [];
  if(!failingShots.length)return generateScenesJs(projectId,snapshot,repairNote);
  try{return await regenerateScenesJs(projectId,snapshot,previousScenesJs!,failingShots,repairNote);}
  catch{return generateScenesJs(projectId,snapshot,repairNote);}
}

export async function exportAnimateJob(id:string,projectId:string){
  const job=await db.renderJob.findUniqueOrThrow({where:{id}});
  if(job.projectId!==projectId)throw new Error("Render projesi uyuşmuyor.");
  if(job.status==="COMPLETED" || job.status==="CANCELLED")return;
  const snapshot=animateSnapshot.parse(job.outputFormat);
  // Atomic claim: only a job still in QUEUED/FAILED can transition to RUNNING. Without this,
  // two concurrent calls for the same job id (e.g. a direct scripts/render-queued.ts invocation
  // racing the queue dispatch) would both pass the COMPLETED/CANCELLED guard above and both render,
  // each writing its own generatedVideo row.
  const claim=await db.renderJob.updateMany({where:{id,status:{in:["QUEUED","FAILED"]}},data:{status:"RUNNING",progress:0,startedAt:new Date(),errorMessage:null,engine:"ANIMATE",engineVersion:ANIMATE_ENGINE_VERSION}});
  if(claim.count!==1)return;
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-piece-"));
  let uploadedFile:string|undefined;
  try{
    const voiceBytes=await readMedia(snapshot.audioFile);
    let repairNote:string|undefined;
    let previousScenesJs:string|undefined;
    let last:{video:string;textCheck:string|null;log:string}|undefined;
    for(let attempt=1;attempt<=MAX_ATTEMPTS;attempt++){
      await db.renderJob.updateMany({where:{id,status:"RUNNING"},data:{progress:Math.min(90,attempt*20)}});
      const scenes=await nextScenes(projectId,snapshot,repairNote,previousScenesJs);
      const score=await generateScoreJs(projectId,snapshot);
      await writePiece(dir,snapshot,scenes.value.scenesJs,score.value.scoreJs);
      await writeFile(path.join(dir,"voice","voice.mp3"),voiceBytes);
      const result=await runAnimateSandbox(dir);
      if(result.ok && result.video){last={video:result.video,textCheck:result.textCheck,log:result.log};break;}
      const failLines=(result.review?.out ?? result.build?.out ?? result.export?.out ?? result.log).split("\n").filter(l=>/FAIL/.test(l)).slice(0,15).join("\n");
      repairNote=`Attempt ${attempt} failed at stage "${result.stage}" (textCheck=${result.textCheck}). Fix exactly this, keep everything else the same:\n`+(failLines||result.log.slice(0,2000));
      previousScenesJs=scenes.value.scenesJs;
      if(attempt===MAX_ATTEMPTS)throw new Error("Animate render "+MAX_ATTEMPTS+" denemede de kalite kontrolünü geçemedi: "+repairNote.slice(0,300));
    }
    const binary=await readFile(path.join(dir,last!.video));
    const meta=inspectMp4(binary);
    if(Math.abs(meta.duration-snapshot.durationSec)>1.5)throw new Error("Animate render süresi beklenenden farklı.");
    const file=id+".mp4";
    await storeVideo(file,binary);
    uploadedFile=file;
    await db.$transaction([
      db.generatedVideo.create({data:{projectId,renderJobId:id,filePath:file,fileSizeBytes:binary.length,durationSec:meta.duration}}),
      db.renderJob.update({where:{id},data:{status:"COMPLETED",progress:100,completedAt:new Date()}}),
      db.project.update({where:{id:projectId},data:{status:"COMPLETED"}}),
      db.activityLog.create({data:{projectId,message:"Animate MP4 doğrulandı (text check: "+last!.textCheck+")."}}),
    ]);
    // Best-effort, non-blocking: a vision-model second opinion on the result (see animate-quality.ts).
    // Never let this affect the job's COMPLETED status — no QUALITY_CONTROL model configured, a budget
    // ceiling, or a flaky call must not turn an already-valid render into a failure.
    try{
      const phoneSheet=await readFile(path.join(dir,"review","phone.jpg"));
      const review=await reviewRenderFrames(projectId,snapshot,phoneSheet.toString("base64"));
      const v=review.value;
      await db.activityLog.create({data:{projectId,message:`AI kalite incelemesi (${review.model}) — konu uyumu: ${v.conceptFidelity}/10, stil uyumu: ${v.styleAuthenticity}/10. ${v.overallNote}`+(v.visualIssues.length?" Görsel notlar: "+v.visualIssues.join("; "):"")}});
    }catch(e){
      await db.activityLog.create({data:{projectId,level:"WARN",message:"AI kalite incelemesi atlandı: "+(e instanceof Error?e.message.slice(0,200):"bilinmeyen hata")}});
    }
  }catch(e){
    if(uploadedFile)await removeMedia(uploadedFile).catch(()=>{});
    const message=e instanceof Error?e.message.slice(0,450):"Animate render başarısız.";
    await db.$transaction([db.renderJob.update({where:{id},data:{status:"FAILED",errorMessage:message}}),db.project.update({where:{id:projectId},data:{status:"REVIEW_REQUIRED"}}),db.activityLog.create({data:{projectId,level:"ERROR",message}})]);
    throw e;
  }finally{await rm(dir,{recursive:true,force:true});}
}
