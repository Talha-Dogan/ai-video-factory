import { Queue } from "bullmq";
import { redis } from "@/lib/redis";
import { PIPELINE_QUEUE_NAME } from "./config";

export { PIPELINE_QUEUE_NAME };

export type PipelineStage =
  | "trend_scanning"
  | "trend_analysis"
  | "researching"
  | "concept_generating"
  | "voice_generating"
  | "audio_analyzing"
  | "storyboard_building"
  | "scene_spec_generating"
  | "scene_rendering"
  | "timeline_building"
  | "rendering"
  | "quality_check";

export interface PipelineJobData {
  projectId: string;
  stage: PipelineStage;
  renderJobId?: string;
}

declare global {
   
  var __pipelineQueue: Queue<PipelineJobData> | undefined;
}

export const pipelineQueue =
  globalThis.__pipelineQueue ??
  new Queue<PipelineJobData>(PIPELINE_QUEUE_NAME, { connection: redis });

if (process.env.NODE_ENV !== "production") {
  globalThis.__pipelineQueue = pipelineQueue;
}
