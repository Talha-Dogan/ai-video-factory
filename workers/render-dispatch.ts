import {db} from "@/lib/db";
import {pipelineQueue} from "@/lib/queue/pipeline";

// PostgreSQL owns the durable queue. BullMQ job IDs make dispatch idempotent.
export async function dispatchQueuedRenders() {
  const rows = await db.renderJob.findMany({
    where: {status:"QUEUED"}, orderBy:{queuedAt:"asc"}, take:100,
    select:{id:true,projectId:true},
  });
  for (const row of rows) {
    await pipelineQueue.add("rendering",{stage:"rendering",projectId:row.projectId,renderJobId:row.id},{jobId:row.id});
  }
}
