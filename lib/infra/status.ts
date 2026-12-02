import { db } from "@/lib/db";
import {usesObjectStorage} from "@/lib/production/storage";

export interface InfraStatus {
  name: string;
  ok: boolean;
  detail: string;
}

export async function getInfraStatus(): Promise<InfraStatus[]> {
  const database=await db
    .$queryRaw`SELECT 1`
    .then(() => ({ name: "PostgreSQL", ok: true, detail: "Bağlantı sağlıklı" }))
    .catch((err: Error) => ({ name: "PostgreSQL", ok: false, detail: err.message }));

  return [
    database,
    {name:"Nesne depolama",ok:usesObjectStorage,detail:usesObjectStorage?"Cloudflare R2 yapılandırıldı":"R2 ortam değişkenleri eksik"},
    {name:"Video render worker",ok:true,detail:"GitHub Actions her 5 dakikada kuyruğu kontrol eder"},
  ];
}
