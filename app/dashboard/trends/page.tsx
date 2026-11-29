import { db } from "@/lib/db";
import { PageHeader } from "@/components/dashboard/page-header";
import { ScanButton } from "@/components/dashboard/scan-button";
import { categories, type Source } from "@/lib/trends/sources";
import { labels, weights } from "@/lib/trends/scoring";
import { CandidateActions } from "./candidate-actions";
import { startScan } from "./actions";

const keys = Object.keys(weights) as (keyof typeof weights)[];
const statuses = {PENDING:"Bekliyor", SELECTED:"Seçildi", SAVED:"Kaydedildi", REJECTED:"Reddedildi"};
const panel = "space-y-3 rounded-lg border border-border bg-surface p-4";
const format = (n: number | null | undefined) => n == null ? "Veri yok" : n.toLocaleString("tr-TR",{maximumFractionDigits:2});
type Detail = { values?: Partial<Record<keyof typeof weights, number | null>>; hook?:string; duration?:number; usdPerMinute?:number };

export default async function TrendsPage() {
  const [rows, last] = await Promise.all([
    db.trendCandidate.findMany({include:{project:{select:{title:true,id:true}}},orderBy:[{discoveredAt:"desc"},{score:"desc"}],take:50}),
    db.trendScan.findFirst({orderBy:{createdAt:"desc"}}),
  ]);
  return <main className="space-y-5">
    <PageHeader title="Trend Keşfi" description="YouTube ve Brave Search kaynaklarından video konusu keşfet."/>
    <form action={startScan} className={panel}>
      <fieldset><legend>Kategoriler</legend><div className="mt-2 flex flex-wrap gap-3">{Object.entries(categories).map(([k,title]) =>
        <label key={k}><input type="checkbox" name="category" value={k} defaultChecked={last?.categories.includes(k) ?? true}/> {title}</label>)}</div></fieldset>
      <label className="block">Tahmini üretim maliyeti (USD / dakika) <input className="w-24 rounded border border-border bg-bg px-2" name="rate" type="number" min="0" max="10000" step="0.01" required/></label>
      <ScanButton text="Taramayı başlat"/>
      <p className="text-sm text-text-dim">Google Trends entegrasyonu beklemede. Resmî API sınırlı erişimli alfa aşamasında.</p>
    </form>
    {last && <p role="status">{last.createdAt.toLocaleString("tr-TR")} · {last.summary ?? "Tarama sürüyor…"}</p>}
    {!rows.length && <p>Henüz kaydedilmiş aday yok.</p>}
    <div className="grid items-start gap-4 lg:grid-cols-2">{rows.map(c => {
      const detail = (c.scoreBreakdown ?? {}) as Detail;
      const source = (c.engagementMetrics ?? {}) as Partial<Source>;
      return <article key={c.id} className={panel}>
        <p className="text-sm text-text-dim">{statuses[c.status]} · {c.discoveredAt.toLocaleString("tr-TR")}</p>
        <h2 className="text-lg font-semibold">{c.suggestedTitle}</h2><p>{c.topicName} · {format(c.score)}/100</p>
        <p>{c.relevanceReason}</p>{detail.hook && <p><strong>Açılış</strong> · {detail.hook}</p>}
        <p><strong>Anlatım açısı</strong> · {c.storytellingAngle}</p>
        <p>{detail.duration && `Tahmini süre ${detail.duration} sn · `}Tahmini maliyet {c.estimatedProductionCost.toString()} USD</p>
        <p>{source.publisher} · {categories[source.category ?? ""]} · {source.title}</p>
        {c.sourceUrls.filter(url=>/^https?:\/\//i.test(url)).map(url=><a className="block break-all text-accent underline" key={url} href={url} target="_blank" rel="noreferrer">{url}</a>)}
        {c.sourcePlatform === "YOUTUBE" && <p>İzlenme {format(source.views)} · Beğeni {format(source.likes)} · Yorum {format(source.comments)} · Büyüme {format(c.growthVelocity)} (izlenme/saat)</p>}
        <p>Arama ilgisi · {format(c.searchInterest)}</p>
        <ul className="grid grid-cols-2 gap-1 text-sm">{keys.map(k=><li key={k}>{labels[k]} (%{weights[k]}) · {format(detail.values?.[k])}</li>)}</ul>
        <p className="text-xs text-text-dim">İvme puanı saatlik izlenmenin logaritmasıyla hesaplanır. İlk gözlemde yayın tarihinden beri ortalama kullanılır. Etkileşim, izlenme başına görülebilen beğeni ve yorumlara dayanır. Eksik ölçümler puan getirmez. Nitel puanlar TREND modelinin tahminidir.</p>
        <CandidateActions id={c.id} status={c.status} projectId={c.project?.id} projectTitle={c.project?.title}/>

        {source.category && detail.usdPerMinute != null && <form action={startScan}>
          <input type="hidden" name="category" value={source.category}/><input type="hidden" name="rate" value={detail.usdPerMinute}/>
          <ScanButton text="Kategoriyi yeniden tara"/></form>}
      </article>;
    })}</div></main>;
}
