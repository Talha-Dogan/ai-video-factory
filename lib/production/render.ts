import path from "node:path";
import {fork} from "node:child_process";
import {mkdir,readFile} from "node:fs/promises";
import {z} from "zod";
import {db} from "@/lib/db";
import {mediaPath,mediaRoot} from "./storage";
import {inspectMp4} from "./mp4";
import {renderSnapshot} from "./render-spec";
import {agent} from "./agent";
export async function exportJob(id:string,projectId:string){
  const job=await db.renderJob.findUniqueOrThrow({where:{id}});
  if(job.projectId!==projectId)throw new Error("Render projesi uyuşmuyor.");
  if(job.status==="COMPLETED" || job.status==="CANCELLED")return;
  try {
  const input=renderSnapshot.parse(job.outputFormat),file=id+".mp4";
  await mkdir(mediaRoot,{recursive:true});
  const audio="data:audio/mpeg;base64,"+(await readFile(mediaPath(input.audioFile))).toString("base64");
  await db.renderJob.update({where:{id},data:{status:"RUNNING",progress:0,startedAt:new Date(),errorMessage:null}});
    await new Promise<void>((resolve,reject)=>{
      const child=fork(path.resolve("render/export.mjs"),[],{execArgv:[],stdio:["ignore","inherit","inherit","ipc"]});
      const timeout=setTimeout(()=>child.kill(),30*60000);
      child.once("error",e=>{clearTimeout(timeout);reject(e);});
      child.on("message",(m:unknown)=>{const val=z.object({progress:z.number().int().min(0).max(95)}).safeParse(m);
        if(val.success)void db.renderJob.updateMany({where:{id,status:"RUNNING",progress:{lt:val.data.progress}},data:{progress:val.data.progress}}).catch(()=>{});});
      child.once("exit",code=>{clearTimeout(timeout);if(code===0)resolve();else reject(new Error("Remotion dışa aktarımı başarısız. Render paketlerini ve Chrome kurulumunu kontrol edin."));});
      child.send({props:{...input,audio},file:mediaPath(file)});
    });
    const binary=await readFile(mediaPath(file)),meta=inspectMp4(binary);
    if(meta.width!==1080 || meta.height!==1920 || Math.abs(meta.duration-input.duration)>.1)throw new Error("Çözünürlük veya süre kalite kontrolü başarısız.");
    const qc=await agent(job.projectId,"QUALITY_CONTROL","Review the supplied editing plan and technical results. Return {pass:boolean,notes:string}. Flag empty captions, unsupported claims, timeline gaps or severe issues. Do not claim visual inspection.",{meta,scenes:input.scenes,captions:input.captions},z.object({pass:z.boolean(),notes:z.string().max(3000)}));
    if(!qc.value.pass)throw new Error("Kalite incelemesi: "+qc.value.notes);
    await db.$transaction([
      db.generatedVideo.create({data:{projectId:job.projectId,renderJobId:id,filePath:file,fileSizeBytes:binary.length,durationSec:meta.duration}}),
      db.renderJob.update({where:{id},data:{status:"COMPLETED",progress:100,completedAt:new Date()}}),
      db.project.update({where:{id:job.projectId},data:{status:"COMPLETED"}}),
      db.activityLog.create({data:{projectId:job.projectId,message:"MP4 doğrulandı. "+qc.value.notes}}),
    ]);
  }catch(e){
    const message=e instanceof Error?e.message.slice(0,450):"Render başarısız.";
    await db.$transaction([db.renderJob.update({where:{id},data:{status:"FAILED",errorMessage:message}}),db.project.update({where:{id:job.projectId},data:{status:"REVIEW_REQUIRED"}}),db.activityLog.create({data:{projectId:job.projectId,level:"ERROR",message}})]);
    throw e;
  }
}
