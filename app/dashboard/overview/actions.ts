"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { preference } from "@/lib/production/preferences";

const draftSchema = z.object({
  prompt: z.string().trim().min(12).max(2000),
  requestId: z.uuid(),
  design: preference,
});

export async function createVideoDraft(input: unknown) {
  const { id: userId } = await requireUser();
  const draft = draftSchema.safeParse(input);
  if (!draft.success) return { error: "Video fikrini 12–2000 karakter arasında yaz." };

  const { prompt, requestId, design } = draft.data;
  const id = "studio-" + requestId;
  const title = Array.from(prompt.replace(/\s+/g, " ")).slice(0, 78).join("");

  try {
    await db.project.create({
      data: {
        id, userId, title, topic: prompt,
        activityLogs: {
          create: { userId, metadata: design, message: "Metinden video taslağı oluşturuldu." },
        },
      },
    });
  } catch {
    const existing = await db.project.findFirst({ where: { id, userId, topic: prompt }, select: { id: true } }).catch(() => null);
    if (!existing) return { error: "Taslak kaydedilemedi. Bağlantıyı kontrol edip tekrar dene." };
  }

  revalidatePath("/dashboard/overview");
  revalidatePath("/dashboard/production");
  return { id };
}
