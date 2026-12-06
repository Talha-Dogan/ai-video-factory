import { db } from "@/lib/db";
import { PageHeader } from "@/components/dashboard/page-header";
import { ScanButton } from "@/components/dashboard/scan-button";
import { Panel } from "@/components/dashboard/panel";
import { Badge } from "@/components/dashboard/badge";
import { categories, type Source } from "@/lib/trends/sources";
import { labels, weights } from "@/lib/trends/scoring";
import { CandidateActions } from "./candidate-actions";
import { startScan } from "./actions";

const keys = Object.keys(weights) as (keyof typeof weights)[];
const statuses = {PENDING:"Bekliyor", SELECTED:"Seçildi", SAVED:"Kaydedildi", REJECTED:"Reddedildi"};
const statusTone = {PENDING:"neutral", SELECTED:"accent", SAVED:"success", REJECTED:"danger"} as const;
const format = (n: number | null | undefined) => n == null ? "Veri yok" : n.toLocaleString("tr-TR",{maximumFractionDigits:2});
type Detail = { values?: Partial<Record<keyof typeof weights, number | null>>; hook?:string; duration?:number; usdPerMinute?:number };

export default async function TrendsPage() {
  const [rows, last] = await Promise.all([
    db.trendCandidate.findMany({include:{project:{select:{title:true,id:true}}},orderBy:[{discoveredAt:"desc"},{score:"desc"}],take:50}),
    db.trendScan.findFirst({orderBy:{createdAt:"desc"}}),
  ]);
  return <main>
    <PageHeader title="Trend Keşfi" description="YouTube ve Brave Search kaynaklarından video konusu keşfet."/>
    <Panel as="form" action={startScan} className="space-y-4">
      <fieldset>
        <legend className="text-xs font-semibold uppercase tracking-wide text-text-dim">Kategoriler</legend>
        <div className="mt-2 flex flex-wrap gap-2">{Object.entries(categories).map(([k,title]) =>
          <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm text-text-dim transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:checked]:text-accent">
            <input type="checkbox" className="accent-current" name="category" value={k} defaultChecked={last?.categories.includes(k) ?? true}/> {title}
          </label>)}</div>
      </fieldset>
      <label className="block text-sm text-text-dim">
        Tahmini üretim maliyeti (USD / dakika)
        <input className="mt-1 block w-32 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm text-text outline-none focus:border-accent" name="rate" type="number" min="0" max="10000" step="0.01" required/>
      </label>
      <ScanButton text="Taramayı başlat"/>
      <p className="text-xs text-text-dim">Google Trends entegrasyonu beklemede. Resmî API sınırlı erişimli alfa aşamasında.</p>
    </Panel>
    {last && <p role="status" className="mt-4 text-sm text-text-dim">{last.createdAt.toLocaleString("tr-TR")} · {last.summary ?? "Tarama sürüyor…"}</p>}
    {!rows.length && <p className="mt-4 text-sm text-text-dim">Henüz kaydedilmiş aday yok.</p>}
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">{rows.map(c => {
      const detail = (c.scoreBreakdown ?? {}) as Detail;
      const source = (c.engagementMetrics ?? {}) as Partial<Source>;
      return <Panel as="article" key={c.id} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Badge tone={statusTone[c.status]}>{statuses[c.status]}</Badge>
          <span className="text-xs text-text-dim">{c.discoveredAt.toLocaleString("tr-TR")}</span>
        </div>
        <div>
          <h2 className="text-base font-semibold text-text">{c.suggestedTitle}</h2>
          <p className="mt-0.5 text-sm text-text-dim">{c.topicName} · <span className="font-medium text-text">{format(c.score)}/100</span></p>
        </div>
        <p className="text-sm text-text">{c.relevanceReason}</p>
        {detail.hook && <p className="text-sm text-text-dim"><span className="font-medium text-text">Açılış</span> · {detail.hook}</p>}
        <p className="text-sm text-text-dim"><span className="font-medium text-text">Anlatım açısı</span> · {c.storytellingAngle}</p>
        <p className="text-sm text-text-dim">{detail.duration && `Tahmini süre ${detail.duration} sn · `}Tahmini maliyet {c.estimatedProductionCost.toString()} USD</p>
        <p className="text-sm text-text-dim">{source.publisher} · {categories[source.category ?? ""]} · {source.title}</p>
        {c.sourceUrls.filter(url=>/^https?:\/\//i.test(url)).map(url=><a className="block break-all text-sm text-accent hover:underline" key={url} href={url} target="_blank" rel="noreferrer">{url}</a>)}
        {c.sourcePlatform === "YOUTUBE" && <p className="text-sm text-text-dim">İzlenme {format(source.views)} · Beğeni {format(source.likes)} · Yorum {format(source.comments)} · Büyüme {format(c.growthVelocity)} (izlenme/saat)</p>}
        <p className="text-sm text-text-dim">Arama ilgisi · {format(c.searchInterest)}</p>
        <ul className="grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-3 text-sm text-text-dim">{keys.map(k=><li key={k}>{labels[k]} (%{weights[k]}) · {format(detail.values?.[k])}</li>)}</ul>
        <p className="text-xs text-text-dim">İvme puanı saatlik izlenmenin logaritmasıyla hesaplanır. İlk gözlemde yayın tarihinden beri ortalama kullanılır. Etkileşim, izlenme başına görülebilen beğeni ve yorumlara dayanır. Eksik ölçümler puan getirmez. Nitel puanlar TREND modelinin tahminidir.</p>
        <CandidateActions id={c.id} status={c.status} projectId={c.project?.id} projectTitle={c.project?.title}/>

        {source.category && detail.usdPerMinute != null && <form action={startScan}>
          <input type="hidden" name="category" value={source.category}/><input type="hidden" name="rate" value={detail.usdPerMinute}/>
          <ScanButton text="Kategoriyi yeniden tara"/></form>}
      </Panel>;
    })}</div>
  </main>;
}
