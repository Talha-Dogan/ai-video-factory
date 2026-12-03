import path from "node:path";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import os from "node:os";
import {db} from "@/lib/db";
import {readMedia,removeMedia,storeVideo} from "./storage";
import {inspectMp4} from "./mp4";
import {animateSnapshot} from "./animate-snapshot";
import {generateScenesJs,generateScoreJs} from "./animate-scene";
import {writePiece} from "./animate-piece";
import {runAnimateSandbox} from "./animate-sandbox";

const ANIMATE_ENGINE_VERSION="7e5eb56"; // vendor/animate/VERSION.md pinned commit
const MAX_ATTEMPTS=3;

export async function exportAnimateJob(id:string,projectId:string){
  const job=await db.renderJob.findUniqueOrThrow({where:{id}});
  if(job.projectId!==projectId)throw new Error("Render projesi uyuşmuyor.");
  if(job.status==="COMPLETED" || job.status==="CANCELLED")return;
  const snapshot=animateSnapshot.parse(job.outputFormat);
  await db.renderJob.update({where:{id},data:{status:"RUNNING",progress:0,startedAt:new Date(),errorMessage:null,engine:"ANIMATE",engineVersion:ANIMATE_ENGINE_VERSION}});
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-piece-"));
  let uploadedFile:string|undefined;
  try{
    const voiceBytes=await readMedia(snapshot.audioFile);
    let repairNote:string|undefined;
    let last:{video:string;textCheck:string|null;log:string}|undefined;
    for(let attempt=1;attempt<=MAX_ATTEMPTS;attempt++){
      await db.renderJob.updateMany({where:{id,status:"RUNNING"},data:{progress:Math.min(90,attempt*20)}});
      const scenes=await generateScenesJs(projectId,snapshot,repairNote);
      const score=await generateScoreJs(projectId,snapshot);
      await writePiece(dir,snapshot,scenes.value.scenesJs,score.value.scoreJs);
      await writeFile(path.join(dir,"voice","voice.mp3"),voiceBytes);
      const result=await runAnimateSandbox(dir);
      if(result.ok && result.video){last={video:result.video,textCheck:result.textCheck,log:result.log};break;}
      const failLines=(result.review?.out ?? result.build?.out ?? result.export?.out ?? result.log).split("\n").filter(l=>/FAIL/.test(l)).slice(0,15).join("\n");
      repairNote=`Attempt ${attempt} failed at stage "${result.stage}" (textCheck=${result.textCheck}). Fix exactly this, keep everything else the same:\n`+(failLines||result.log.slice(0,2000));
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
  }catch(e){
    if(uploadedFile)await removeMedia(uploadedFile).catch(()=>{});
    const message=e instanceof Error?e.message.slice(0,450):"Animate render başarısız.";
    await db.$transaction([db.renderJob.update({where:{id},data:{status:"FAILED",errorMessage:message}}),db.project.update({where:{id:projectId},data:{status:"REVIEW_REQUIRED"}}),db.activityLog.create({data:{projectId,level:"ERROR",message}})]);
    throw e;
  }finally{await rm(dir,{recursive:true,force:true});}
}
