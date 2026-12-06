"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/current-user";
import { categories } from "@/lib/trends/sources";
import { scan } from "@/lib/trends/scan";

function refresh() {
  revalidatePath("/dashboard/trends");
  revalidatePath("/dashboard/overview");
}
export async function startScan(form: FormData) {
  const user = await requireUser();
  const active = Object.keys(categories).filter(k => form.getAll("category").includes(k));
  const input = String(form.get("rate") ?? "").trim();
  const rate = Number(input);
  if (!active.length || !input || !Number.isFinite(rate) || rate < 0 || rate > 10000)
    throw new Error("Kategori ve geçerli bir dakika maliyeti seçin.");
  await scan(user.id,active,rate);
  refresh();
}
export async function changeCandidate(id: string, _previous: string, form: FormData) {
  const user = await requireUser();
  const action = form.get("intent");
  if (!["select","save","reject"].includes(String(action))) throw new Error("Geçersiz işlem.");
  try {
    await db.$transaction(async tx => {
    const status = action === "select" ? "SELECTED" : action === "save" ? "SAVED" : "REJECTED";
    const changed = await tx.trendCandidate.updateMany({where:{id,status:{not:"SELECTED"},trendScan:{triggeredBy:user.id}},data:{status}});
    if (!changed.count || action !== "select") return;
    const c = await tx.trendCandidate.findFirstOrThrow({where:{id,trendScan:{triggeredBy:user.id}}});
    const project = await tx.project.create({data:{userId:user.id,trendCandidateId:id,title:c.suggestedTitle,
      topic:c.topicName,estimatedCost:c.estimatedProductionCost,status:"QUEUED",engine:"ANIMATE"}});
    await tx.activityLog.create({data:{userId:user.id,projectId:project.id,message:"Konu seçildi: " + c.topicName}});
    });
  } catch {
    return "İşlem kaydedilemedi. Sayfayı yenileyip tekrar deneyin.";
  }
  refresh();
  return "";
}
