import "dotenv/config";

export const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";
export const PIPELINE_QUEUE_NAME = "video-pipeline";
