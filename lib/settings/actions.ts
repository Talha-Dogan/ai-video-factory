"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import {
  testOpenRouter,
  testElevenLabs,
  testYouTube,
  testWebSearch,
  testGoogleAiStudio,
} from "@/lib/providers/connection-tests";

const SETTINGS_PATH = "/dashboard/settings";

const PROVIDER_NAMES = ["OPENROUTER", "ELEVENLABS", "YOUTUBE", "WEB_SEARCH", "GOOGLE_AI_STUDIO"] as const;
type ProviderName = (typeof PROVIDER_NAMES)[number];

function assertProvider(value: FormDataEntryValue | null): ProviderName {
  if (!value || !PROVIDER_NAMES.includes(value as ProviderName)) {
    throw new Error("Geçersiz sağlayıcı");
  }
  return value as ProviderName;
}

export async function saveProviderKeyAction(formData: FormData) {
  await requireUser();
  const provider = assertProvider(formData.get("provider"));
  const apiKey = String(formData.get("apiKey") ?? "").trim();

  const existing = await db.providerConfiguration.findUnique({ where: { provider } });
  const config = (existing?.config as Prisma.InputJsonValue) ?? {};

  await db.providerConfiguration.upsert({
    where: { provider },
    create: {
      provider,
      encryptedApiKey: apiKey ? encryptSecret(apiKey) : null,
      isActive: apiKey.length > 0,
      config,
    },
    update: {
      // Leave the stored key untouched if the field was submitted blank
      // (the UI never re-renders a real key, so blank means "unchanged").
      ...(apiKey ? { encryptedApiKey: encryptSecret(apiKey) } : {}),
      isActive: apiKey ? true : existing?.isActive ?? false,
      lastTestStatus: "UNTESTED",
      lastTestMessage: null,
    },
  });

  revalidatePath(SETTINGS_PATH);
}

export async function saveElevenLabsOptionsAction(formData: FormData) {
  await requireUser();
  const config = {
    voiceId: String(formData.get("voiceId") ?? ""),
    modelId: String(formData.get("modelId") ?? "eleven_turbo_v2_5"),
    speed: Number(formData.get("speed") ?? 1),
    stability: Number(formData.get("stability") ?? 0.5),
    similarity: Number(formData.get("similarity") ?? 0.75),
    style: Number(formData.get("style") ?? 0.3),
  };

  await db.providerConfiguration.upsert({
    where: { provider: "ELEVENLABS" },
    create: { provider: "ELEVENLABS", config, isActive: false },
    update: { config },
  });

  revalidatePath(SETTINGS_PATH);
}

const TEST_FNS: Record<ProviderName, (apiKey: string) => Promise<{ success: boolean; message: string }>> = {
  OPENROUTER: testOpenRouter,
  ELEVENLABS: testElevenLabs,
  YOUTUBE: testYouTube,
  WEB_SEARCH: testWebSearch,
  GOOGLE_AI_STUDIO: testGoogleAiStudio,
};

export async function testProviderConnectionAction(formData: FormData) {
  await requireUser();
  const provider = assertProvider(formData.get("provider"));
  const record = await db.providerConfiguration.findUnique({ where: { provider } });

  if (!record?.encryptedApiKey) {
    await db.providerConfiguration.upsert({
      where: { provider },
      create: { provider, lastTestStatus: "FAILED", lastTestMessage: "API anahtarı girilmedi", lastTestedAt: new Date() },
      update: { lastTestStatus: "FAILED", lastTestMessage: "API anahtarı girilmedi", lastTestedAt: new Date() },
    });
    revalidatePath(SETTINGS_PATH);
    return;
  }

  const apiKey = decryptSecret(record.encryptedApiKey);
  const result = await TEST_FNS[provider](apiKey);

  await db.providerConfiguration.update({
    where: { provider },
    data: {
      lastTestStatus: result.success ? "SUCCESS" : "FAILED",
      lastTestMessage: result.message,
      lastTestedAt: new Date(),
    },
  });

  revalidatePath(SETTINGS_PATH);
}

const AGENT_ROLES = [
  "TREND",
  "RESEARCH",
  "EDITORIAL",
  "SCRIPT",
  "STORYBOARD",
  "AUDIO_PLANNING",
  "SCENE_PLANNING",
  "CAPTION",
  "QUALITY_CONTROL",
] as const;

export async function saveModelConfigAction(formData: FormData) {
  await requireUser();
  const agentRoleRaw = String(formData.get("agentRole"));
  if (!AGENT_ROLES.includes(agentRoleRaw as (typeof AGENT_ROLES)[number])) {
    throw new Error("Geçersiz agent rolü");
  }
  const agentRole = agentRoleRaw as (typeof AGENT_ROLES)[number];
  const modelId = String(formData.get("modelId") ?? "").trim();
  const fallbackModelId = String(formData.get("fallbackModelId") ?? "").trim();

  if (!modelId) return;

  await db.modelConfiguration.upsert({
    where: { agentRole },
    create: { agentRole, modelId, fallbackModelId: fallbackModelId || null },
    update: { modelId, fallbackModelId: fallbackModelId || null },
  });

  revalidatePath(SETTINGS_PATH);
}
