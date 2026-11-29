import { db } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { youtube } from "./youtube";
import { brave } from "./brave";
import { evaluate, EvaluationError } from "./editorial";
import { rank } from "./scoring";
import { normalize, type Source } from "./sources";

const day = 86400000;
const numberColumn = (value: number | null) => value !== null && value <= 2147483647 ? value : null;
function snapshot(s: Source, capturedAt: Date) {
  return { capturedAt, views: numberColumn(s.views), likes: numberColumn(s.likes), comments: numberColumn(s.comments), metrics: { ...s } };
}
async function collect(keys: Map<string,string>, categories: string[], tracked: Map<string,string[]>, notes: string[]) {
  const groups = await Promise.all(([["YOUTUBE", youtube], ["WEB_SEARCH", brave]] as const).map(async ([name, fetcher]) => {
    const key = keys.get(name);
    const rows: Source[] = [];
    if (!key) { notes.push(name + " yapılandırılmadı."); return rows; }
    for (const category of categories) {
      try {
        rows.push(...await fetcher(key, category, tracked.get(category)));
        if (name === "WEB_SEARCH" && category !== categories.at(-1)) await new Promise(resolve => setTimeout(resolve, 1050));
      } catch (error) {
        const reason = error instanceof Error && /^HTTP \d+$/.test(error.message) ? error.message : "bağlantı hatası";
        notes.push(`${name} / ${category}: ${reason}.`);
        if (["HTTP 401","HTTP 403","HTTP 429"].includes(reason)) break;
      }
    }
    return rows;
  }));
  return [...new Map(groups.flat().map(s => [s.url, s])).values()];
}

export async function scan(userId: string, categories: string[], usdPerMinute: number) {
  const run = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(8172601)`;
    await tx.trendScan.updateMany({
      where: { status: "running", createdAt: { lt: new Date(Date.now() - 30 * 60000) } },
      data: { status: "failed", summary: "Önceki tarama kesintiye uğradı. Yeniden tarayabilirsiniz." },
    });
    if (await tx.trendScan.findFirst({ where: { status: "running" }, select: { id: true } })) return null;
    return tx.trendScan.create({ data: { triggeredBy: userId, categories, status: "running" } });
  });
  if (!run) return;
  const notes: string[] = [];
  let failure = "Tarama tamamlanamadı.";
  try {
    const [providers, model, recent, projects] = await Promise.all([
      db.providerConfiguration.findMany({ where: { isActive: true, provider: { in: ["OPENROUTER","YOUTUBE","WEB_SEARCH"] } } }),
      db.modelConfiguration.findUnique({ where: { agentRole: "TREND" } }),
      db.trendCandidate.findMany({ where: { discoveredAt: { gte: new Date(Date.now() - 7 * day) } },
        include: { snapshots: { orderBy: { capturedAt: "desc" }, take: 1 } } }),
      db.project.findMany({ select: { topic: true, title: true } }),
    ]);
    const keys = new Map<string,string>();
    for (const p of providers) if (p.encryptedApiKey) keys.set(p.provider, decryptSecret(p.encryptedApiKey));
    const router = keys.get("OPENROUTER");
    if (!router || !model) { failure = "API Ayarları’nda OpenRouter anahtarı ve TREND modeli gerekli."; throw Error(); }
    const tracked = new Map<string,string[]>();
    for (const c of recent) {
      const m = c.engagementMetrics as Partial<Source> | null;
      if (m?.category && m.url && c.sourcePlatform === "YOUTUBE") tracked.set(m.category, [...tracked.get(m.category) ?? [], m.url]);
    }
    const sources = await collect(keys, categories, tracked, notes);
    if (!sources.length && notes.length) { failure = "Kaynak verisi alınamadı."; throw Error(); }
    const time = new Date();
    const byUrl = new Map(recent.flatMap(c => c.sourceUrls.map(url => [url,c] as const)));
    const fresh: Source[] = [];
    for (const s of sources) {
      const c = byUrl.get(s.url);
      if (!c) { fresh.push(s); continue; }
      if (s.platform !== "YOUTUBE") continue;
      const last = c.snapshots[0];
      const previous = (last?.metrics as Partial<Source> | null)?.views ?? last?.views;
      const hours = last ? (time.getTime() - last.capturedAt.getTime()) / 3600000 : 0;
      if (last && hours < 1/60) continue;
      const velocity = hours > 0 && previous != null && s.views !== null ? (s.views - previous) / hours : null;
      const old = c.scoreBreakdown as {values?: {relevance: number}} | null;
      const updated = old?.values ? rank(s, velocity, {relevance: old.values.relevance, competition: c.competitionEstimate, visual: c.visualPotential, confidence: c.factCheckConfidence}, time.getTime()) : null;
      await db.trendCandidate.update({where:{id:c.id}, data:{growthVelocity:velocity, engagementMetrics:{...s},
        ...(updated ? {score:updated.score, scoreBreakdown:{...old,values:updated.values}} : {}),
        snapshots:{create:snapshot(s,time)}}});
    }
    const excluded = [...recent.map(c => c.topicName), ...projects.map(p => p.topic)];
    failure = "TREND modeli geçerli bir değerlendirme döndürmedi.";
    const judgments = fresh.length ? await evaluate(router, model.modelId, fresh, excluded).catch(error => {
      if (!model.fallbackModelId || model.fallbackModelId === model.modelId) throw error;
      return evaluate(router, model.fallbackModelId, fresh, excluded);
    }) : [];
    const ranked = judgments.filter(j => fresh[j.index] && j.relevance >= 60 && j.confidence >= 50)
      .map(j => ({ j, s: fresh[j.index], ...rank(fresh[j.index], null, j, time.getTime()) })).sort((a,b) => b.score-a.score);
    failure = "Tarama sonuçları kaydedilemedi.";
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(8172601)`;
      const existing = await tx.trendCandidate.findMany({where:{OR:[{discoveredAt:{gte:new Date(Date.now()-7*day)}},{project:{isNot:null}}]},select:{topicName:true,suggestedTitle:true,sourceUrls:true}});
      const seen = new Set([...existing.flatMap(c => [c.topicName,c.suggestedTitle]), ...projects.flatMap(p=>[p.topic,p.title])].map(normalize));
      const urls = new Set(existing.flatMap(c=>c.sourceUrls));
      let count = 0;
      for (const {j,s,score,values} of ranked) {
        if (urls.has(s.url) || [j.topic,j.title,s.title].some(t=>seen.has(normalize(t)))) continue;
        await tx.trendCandidate.create({data:{ trendScanId:run.id, topicName:j.topic,suggestedTitle:j.title,
          sourcePlatform:s.platform,sourceUrls:[s.url], engagementMetrics:{...s}, discoveredAt:time,
          relevanceReason:j.reason,storytellingAngle:j.angle,visualPotential:j.visual,competitionEstimate:j.competition,
          factCheckConfidence:j.confidence,estimatedProductionCost:usdPerMinute*j.duration/60,score,
          scoreBreakdown:{values,hook:j.hook,duration:j.duration,usdPerMinute}, snapshots:{create:snapshot(s,time)} }});
        [j.topic,j.title,s.title].forEach(t=>seen.add(normalize(t))); urls.add(s.url);
        if (++count === 5) break;
      }
      const summary = [`${sources.length} kaynak incelendi. ${count}/5 yeni aday kaydedildi.`, ...notes].join(" ");
      await tx.trendScan.update({where:{id:run.id},data:{status:notes.length?"partial":"completed",summary}});
      await tx.activityLog.create({data:{userId,message:summary}});
    });
  } catch (error) {
    const summary = [error instanceof EvaluationError ? error.message : failure,...notes].join(" ");
    await db.$transaction([db.trendScan.update({where:{id:run.id},data:{status:"failed",summary}}),
      db.activityLog.create({data:{userId,level:"ERROR",message:summary}})]);
  }
}
