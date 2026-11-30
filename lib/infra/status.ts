import { QueueGetters } from "bullmq";
import IORedis from "ioredis";
import { db } from "@/lib/db";
import { PIPELINE_QUEUE_NAME, REDIS_URL } from "@/lib/queue/config";

export interface InfraStatus {
  name: string;
  ok: boolean;
  detail: string;
}

async function checkQueue(): Promise<[InfraStatus, InfraStatus]> {
  const redisStatus = { name: "Redis", ok: false, detail: "Bağlantı kurulamadı" };
  const workerStatus = { name: "Render worker", ok: false, detail: "Redis üzerinden doğrulanamadı" };
  // Dashboard probes must finish during outages. The production worker retries indefinitely.
  const probe = new IORedis(REDIS_URL, {
    lazyConnect: true, connectTimeout: 2000, commandTimeout: 2000,
    maxRetriesPerRequest: 0, retryStrategy: () => null,
  });
  // The awaited probe reports connection errors below; avoid duplicate ioredis diagnostics.
  probe.on("error", () => {});
  let queue: QueueGetters | undefined;
  try {
    await probe.connect();
    await probe.ping();
    redisStatus.ok = true;
    redisStatus.detail = "Bağlantı sağlıklı";

    queue = new QueueGetters(PIPELINE_QUEUE_NAME, { connection: probe });
    const workers = await queue.getWorkers();
    // An unsupported CLIENT LIST can return a diagnostic row without a worker ID.
    if (workers.every(worker => worker.id)) {
      workerStatus.ok = workers.length > 0;
      workerStatus.detail = workerStatus.ok ? `${workers.length} bağlı worker` : "Bağlı worker yok";
    }
  } catch {
    // Keep Redis connectivity and worker visibility as independent results.
  } finally {
    probe.disconnect();
    await queue?.close();
  }
  return [redisStatus, workerStatus];
}

export async function getInfraStatus(): Promise<InfraStatus[]> {
  const [database, [redisStatus, workerStatus]] = await Promise.all([
    db
      .$queryRaw`SELECT 1`
      .then(() => ({ name: "PostgreSQL", ok: true, detail: "Bağlantı sağlıklı" }))
      .catch((err: Error) => ({ name: "PostgreSQL", ok: false, detail: err.message })),
    checkQueue(),
  ]);

  return [
    database,
    redisStatus,
    { name: "Nesne depolama", ok: false, detail: "Henüz yapılandırılmadı (Milestone 7)" },
    workerStatus,
  ];
}
