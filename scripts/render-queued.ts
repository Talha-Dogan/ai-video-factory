import "dotenv/config";
import {db} from "@/lib/db";
import {exportAnimateJob as runRenderJob} from "@/lib/production/animate-render";

async function main(){
  const jobs=await db.renderJob.findMany({
    where:{status:"QUEUED"},
    orderBy:{queuedAt:"asc"},
    take:3,
    select:{id:true,projectId:true},
  });

  console.log(`[github-renderer] ${jobs.length} queued render job(s)`);
  let failures=0;
  for(const job of jobs){
    console.log(`[github-renderer] rendering ${job.id}`);
    try{
      await runRenderJob(job.id,job.projectId);
    }catch(error){
      // One permanently-broken job must not block every other queued job behind it.
      failures++;
      console.error(`[github-renderer] job ${job.id} failed:`,error);
    }
  }
  if(failures>0)process.exitCode=1;
}

main()
  .catch((error)=>{
    console.error(error);
    process.exitCode=1;
  })
  .finally(()=>db.$disconnect());

