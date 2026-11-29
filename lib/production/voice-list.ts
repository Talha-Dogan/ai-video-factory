"use server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

export async function listVoices() {
  await requireUser();
  const provider = await db.providerConfiguration.findUnique({where:{provider:"ELEVENLABS"}});
  if (!provider?.encryptedApiKey) return {error:"Önce ElevenLabs anahtarını kaydedin."};
  try {
    const response = await fetch("https://api.elevenlabs.io/v2/voices?page_size=100",{
      headers:{"xi-api-key":decryptSecret(provider.encryptedApiKey)},cache:"no-store",signal:AbortSignal.timeout(15000),
    });
    if (!response.ok) return {error:"Sesler alınamadı (HTTP "+response.status+")."};
    const {voices}=z.object({voices:z.array(z.object({voice_id:z.string(),name:z.string()}))}).parse(await response.json());
    return {voices};
  } catch {return {error:"Ses listesi alınamadı. Voice ID alanına doğrudan giriş yapabilirsiniz."};}
}
