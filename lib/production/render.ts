import path from "node:path";
import {fork} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import os from "node:os";
import {z} from "zod";
import {db} from "@/lib/db";
import {readMedia,removeMedia,storeVideo} from "./storage";
import {inspectMp4} from "./mp4";
import {assertRenderOutput,renderSnapshot} from "./render-spec";
import {agent} from "./agent";
export async function exportJob(id:string,projectId:string){
  const job=await db.renderJob.findUniqueOrThrow({where:{id}});
  if(job.projectId!==projectId)throw new Error("Render projesi uyuşmuyor.");
  if(job.status==="COMPLETED" || job.status==="CANCELLED")return;
  let uploadedFile:string|undefined;
  try {
  const input=renderSnapshot.parse(job.outputFormat),file=id+".mp4";
  const temporaryDirectory=await mkdtemp(path.join(os.tmpdir(),"video-factory-"));
  const temporaryOutput=path.join(temporaryDirectory,file);
  const audio="data:audio/mpeg;base64,"+(await readMedia(input.audioFile)).toString("base64");
  await db.renderJob.update({where:{id},data:{status:"RUNNING",progress:0,startedAt:new Date(),errorMessage:null}});
  try{
    await new Promise<void>((resolve,reject)=>{
      const child=fork(path.resolve("render/export.mjs"),[],{execArgv:[],stdio:["ignore","inherit","inherit","ipc"]});
      const timeout=setTimeout(()=>child.kill(),30*60000);
      child.once("error",e=>{clearTimeout(timeout);reject(e);});
      child.on("message",(m:unknown)=>{const val=z.object({progress:z.number().int().min(0).max(95)}).safeParse(m);
        if(val.success)void db.renderJob.updateMany({where:{id,status:"RUNNING",progress:{lt:val.data.progress}},data:{progress:val.data.progress}}).catch(()=>{});});
      child.once("exit",code=>{clearTimeout(timeout);if(code===0)resolve();else reject(new Error("Remotion dışa aktarımı başarısız. Render paketlerini ve Chrome kurulumunu kontrol edin."));});
      child.send({props:{...input,audio},file:temporaryOutput});
    });
    const binary=await readFile(temporaryOutput),meta=inspectMp4(binary);
    assertRenderOutput(meta, input.duration);
    const qc=await agent(job.projectId,"QUALITY_CONTROL","Review the supplied editing plan and technical results. Return {pass:boolean,notes:string}. Flag empty captions, unsupported claims, timeline gaps or severe issues. Do not claim visual inspection.",{meta,scenes:input.scenes,captions:input.captions},z.object({pass:z.boolean(),notes:z.string().max(3000)}));
    if(!qc.value.pass)throw new Error("Kalite incelemesi: "+qc.value.notes);
    await storeVideo(file,binary);
    uploadedFile=file;
    await db.$transaction([
      db.generatedVideo.create({data:{projectId:job.projectId,renderJobId:id,filePath:file,fileSizeBytes:binary.length,durationSec:meta.duration}}),
      db.renderJob.update({where:{id},data:{status:"COMPLETED",progress:100,completedAt:new Date()}}),
      db.project.update({where:{id:job.projectId},data:{status:"COMPLETED"}}),
      db.activityLog.create({data:{projectId:job.projectId,message:"MP4 doğrulandı. "+qc.value.notes}}),
    ]);
  }finally{await rm(temporaryDirectory,{recursive:true,force:true});}
  }catch(e){
    if(uploadedFile)await removeMedia(uploadedFile).catch(()=>{});
    const message=e instanceof Error?e.message.slice(0,450):"Render başarısız.";
    await db.$transaction([db.renderJob.update({where:{id},data:{status:"FAILED",errorMessage:message}}),db.project.update({where:{id:job.projectId},data:{status:"REVIEW_REQUIRED"}}),db.activityLog.create({data:{projectId:job.projectId,level:"ERROR",message}})]);
    throw e;
  }
}
