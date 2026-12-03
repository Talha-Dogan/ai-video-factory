import {db} from "@/lib/db";
import {exportJob} from "./render";
import {exportAnimateJob} from "./animate-render";

export async function runRenderJob(id:string,projectId:string){
  const job=await db.renderJob.findUniqueOrThrow({where:{id},select:{engine:true}});
  if(job.engine==="ANIMATE")return exportAnimateJob(id,projectId);
  return exportJob(id,projectId);
}
