import "dotenv/config";
import { Worker } from "bullmq";
import { exportAnimateJob as runRenderJob } from "@/lib/production/animate-render";
import {dispatchQueuedRenders} from "./render-dispatch";
import { redis } from "@/lib/redis";
import { PIPELINE_QUEUE_NAME, type PipelineJobData } from "@/lib/queue/pipeline";

const worker = new Worker<PipelineJobData>(
  PIPELINE_QUEUE_NAME,
  async (job) => {
    if (job.data.stage === "rendering" && job.data.renderJobId) {
      await runRenderJob(job.data.renderJobId, job.data.projectId);
      return;
    }
    throw new Error(
      `No processor implemented yet for pipeline stage "${job.data.stage}"`
    );
  },
  { connection: redis }
);

worker.on("ready", () => {
  console.log(`[pipeline-worker] listening on queue "${PIPELINE_QUEUE_NAME}"`);
});

let dispatching = false;
async function dispatch() {
  if (dispatching) return;
  dispatching = true;
  try { await dispatchQueuedRenders(); }
  catch { console.error("Render kuyruğu okunamadı. Tekrar denenecek."); }
  finally { dispatching = false; }
}
void dispatch();
setInterval(dispatch, 5000).unref();

worker.on("failed", (job, err) => {
  console.error(`[pipeline-worker] job ${job?.id} failed:`, err.message);
});
