import "dotenv/config";
import {db} from "@/lib/db";
import {exportJob} from "@/lib/production/render";

async function main(){
  const jobs=await db.renderJob.findMany({
    where:{status:"QUEUED"},
    orderBy:{queuedAt:"asc"},
    take:3,
    select:{id:true,projectId:true},
  });

  console.log(`[github-renderer] ${jobs.length} queued render job(s)`);
  for(const job of jobs){
    console.log(`[github-renderer] rendering ${job.id}`);
    await exportJob(job.id,job.projectId);
  }
}

main()
  .catch((error)=>{
    console.error(error);
    process.exitCode=1;
  })
  .finally(()=>db.$disconnect());

