import { db } from "@/lib/db";
import {usesObjectStorage} from "@/lib/production/storage";
import {ANIMATE_ENGINE_ENABLED} from "@/lib/feature-flags";
import {ANIMATE_SANDBOX_IMAGE} from "@/lib/production/animate-sandbox";

export interface InfraStatus {
  name: string;
  ok: boolean;
  detail: string;
}

async function animateStatus(): Promise<InfraStatus> {
  if (!ANIMATE_ENGINE_ENABLED) return {name:"Animate render sandbox",ok:true,detail:"Devre dışı (ANIMATE_ENGINE_ENABLED=false)"};
  const {execFile}=await import("node:child_process");
  const found=await new Promise<boolean>(resolve=>{
    execFile("docker",["image","inspect",ANIMATE_SANDBOX_IMAGE],err=>resolve(!err));
  });
  return {name:"Animate render sandbox",ok:found,detail:found?ANIMATE_SANDBOX_IMAGE+" imajı hazır":ANIMATE_SANDBOX_IMAGE+" imajı bulunamadı (docker build gerekli)"};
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
    await animateStatus(),
  ];
}
