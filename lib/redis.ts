import IORedis from "ioredis";
import { REDIS_URL } from "@/lib/queue/config";

declare global {
   
  var __redis: IORedis | undefined;
}

export const redis =
  globalThis.__redis ??
  new IORedis(REDIS_URL, {
    maxRetriesPerRequest: null,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__redis = redis;
}
