import Link from "next/link";
import {db} from "@/lib/db";
import {requireUser} from "@/lib/auth/current-user";
import {PageHeader} from "@/components/dashboard/page-header";
import {ProductionForm} from "./form";
import {timeline} from "@/lib/production/timeline";
import {RenderRefresh} from "./refresh";
import {DurationForm} from "./duration-form";
import {NewProjectForm} from "./new-project-form";
import {Tracks} from "./tracks";
const panel="rounded-lg border border-border bg-surface p-5 space-y-3";
export default async function ProductionPage({searchParams}:{searchParams:Promise<{project?:string;mode?:string}>}){
  const user=await requireUser(),{project,mode}=await searchParams;
  const projects=await db.project.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},select:{id:true,title:true}});
  const id=mode==="new"?undefined:project??projects[0]?.id;
  const p=id?await db.project.findFirst({where:{id,userId:user.id},include:{researchSources:true,factualClaims:true,videoConcepts:{orderBy:{createdAt:"desc"},take:1},scripts:{orderBy:{createdAt:"desc"},take:1,include:{versions:{orderBy:{versionNumber:"desc"},take:1},storyboards:{orderBy:{createdAt:"desc"},take:1,include:{scenePlans:{orderBy:{orderIndex:"asc"}}}}}},audioAssets:{orderBy:{createdAt:"desc"},take:1},renderJobs:{orderBy:{queuedAt:"desc"},take:5},generatedVideos:{orderBy:{createdAt:"desc"},take:5},activityLogs:{orderBy:{createdAt:"desc"},take:12},apiUsage:true}}):null;
  const idea=p?.videoConcepts[0],script=p?.scripts[0],audio=p?.audioAssets[0];
  const t=p && audio?await timeline(p.id):null;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageHeader title="Proje üretimi"/>
      <nav className="flex flex-wrap gap-2">
        {p && <Link href="/dashboard/production?mode=new" className="rounded-full bg-accent px-3 py-1 text-sm text-accent-foreground">Yeni video</Link>}
        {projects.map(s=>
        <Link key={s.id} href={"/dashboard/production?project="+s.id}
          className={"rounded-full border border-border px-3 py-1 text-sm "+(s.id===p?.id?"bg-surface-2 text-text":"text-text-dim hover:text-text")}>
          {s.title}
        </Link>)}</nav>
    </div>
    {!p?<section className={panel+" max-w-xl"}><h2 className="font-semibold">Yeni video</h2><NewProjectForm/>
      <p className="text-sm text-text-dim">veya <Link className="text-accent underline" href="/dashboard/trends">Trend Keşfi’nde</Link> AI&apos;ın bulduğu bir konu seçin.</p></section>:<>
      <RenderRefresh active={p.status==="RENDERING"}/>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr_320px]">
        {/* Sol: sıradaki adım */}
        <aside className={panel+" lg:max-h-[75vh] lg:overflow-y-auto"}>
          <h2 className="font-semibold">{p.title}</h2>
          <p className="text-xs text-text-dim">Durum: {p.status}</p>
          {((!idea && ["QUEUED","RESEARCHING"].includes(p.status)) || ["SCRIPT_REVIEW","VOICE_GENERATING"].includes(p.status)) &&
            <DurationForm key={p.id + (idea?.id ?? "")} id={p.id} initial={idea?.approxDurationSec ?? 30} rewrite={!!idea}/>}
          {p.status==="SCRIPT_REVIEW" && script &&
            <ProductionForm id={p.id} intent="approve" title="Senaryoyu onayla">
              <textarea name="narration" rows={6} className="w-full bg-bg p-2" defaultValue={script.versions[0]?.narrationText}/>
            </ProductionForm>}
          {(p.status==="VOICE_GENERATING" || p.status==="AUDIO_ANALYZING") && <div className="space-y-2">
            <ProductionForm id={p.id} intent="recording" title="Roger MP3 kaydını kullan"/>
            <ProductionForm id={p.id} intent="voice" title="ElevenLabs ile seslendir"/>
            <Link className="block text-sm text-accent underline" href="/dashboard/settings">Ses ve Voice ID ayarları</Link>
          </div>}
          {t && ["COMPLETED","REVIEW_REQUIRED"].includes(p.status) &&
            <ProductionForm id={p.id} intent="render" title="1080 × 1920 MP4 üret"/>}
        </aside>
        {/* Orta: sahne */}
        <section className={panel+" flex flex-col items-center"}>
          {t?<>
            <div className="mx-auto aspect-[9/16] max-h-[70vh] w-full max-w-[320px] overflow-hidden rounded-xl border border-border bg-black">
              <iframe key={p.updatedAt.toISOString()} title="Remotion önizleme" className="h-full w-full" src={"/api/production/preview/"+p.id}/>
            </div>
            <div className="mt-4 w-full"><Tracks timeline={t}/></div>
          </>:<div className="w-full space-y-3 text-center">
            {idea?<><h3 className="font-semibold">{idea.englishTitle}</h3><p>{idea.openingHook}</p><p>{idea.mainAngle}</p><p>{idea.visualApproach}</p><p>{idea.finalReveal}</p></>
              :<p className="text-text-dim">Konsept hazırlanıyor…</p>}
            {script && <p className="mt-3 text-sm">{script.versions[0]?.narrationText}</p>}
          </div>}
          {t && <div className="mt-3 flex flex-col items-center gap-1">
            <audio aria-label="Proje seslendirmesi" controls preload="metadata" src={"/api/production/media/"+t.audioId+"?type=audio"}/>
            <a className="text-sm text-accent underline" href={"/api/production/media/"+t.audioId+"?type=audio&download"}>Sesi indir (MP3)</a>
          </div>}
        </section>
        {/* Sağ: kaynaklar, kurgu planı, sahneler/altyazılar, geçmiş */}
        <aside className="space-y-4 lg:max-h-[75vh] lg:overflow-y-auto">
          {(p.researchSources.length>0 || p.factualClaims.length>0) && <section className={panel}>
            <h2 className="font-semibold">Kaynaklar</h2>
            {p.researchSources.map(s=><a className="block text-sm text-accent underline" key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
            {p.factualClaims.map(c=><p key={c.id} className="text-sm">{c.claim} · {c.confidenceLevel}</p>)}
          </section>}
          {script && <section className={panel}>
            <h2 className="font-semibold">Kurgu planı</h2>
            <ol className="space-y-1 text-sm">{script.storyboards.flatMap(b=>b.scenePlans).map(s=>
              <li key={s.id}>{s.orderIndex+1}. {s.purpose} · {s.approxDurationSec} sn · {s.visualDescription}</li>)}</ol>
          </section>}
          {t && <section className={panel}>
            <h2 className="font-semibold">Sahneler ve altyazılar</h2>
            {t.scenes.map((s,i)=><details key={s.id}><summary>{i+1}. {s.title} · {s.start}–{s.end} kare</summary>
              <p className="text-sm">{s.description}</p>
              <ProductionForm id={p.id} intent="edit" title="Düzenlemeyi kaydet">
                <input type="hidden" name="scene" value={s.id}/>
                {i<t.scenes.length-1 && <label>Bitiş karesi <input className="bg-bg" name="end" type="number" min={s.start+1} max={t.scenes[i+1].end-1} defaultValue={s.end}/></label>}
                {t.captions.filter(c=>c.start>=s.start&&c.start<s.end).map(c=><label key={c.id} className="block">{c.start}–{c.end} <input className="bg-bg" name={"caption-"+c.id} defaultValue={c.text}/></label>)}
              </ProductionForm>
              <ProductionForm id={p.id} intent="regenerate" title="Sahneyi yeniden üret"><input type="hidden" name="scene" value={s.id}/></ProductionForm>
            </details>)}
          </section>}
          <section className={panel}>
            <h2 className="font-semibold">Üretim geçmişi</h2>
            {p.renderJobs.map(j=><p key={j.id} className="text-sm">{j.status} · %{j.progress} {j.errorMessage}</p>)}
            {p.generatedVideos.map(v=><div key={v.id} className="space-y-1"><video controls className="max-h-60 w-full" src={"/api/production/media/"+v.id}/><a className="block text-sm text-accent underline" href={"/api/production/media/"+v.id+"?download"}>MP4 indir</a></div>)}
            <p className="text-sm text-text-dim">Kaydedilen API maliyeti: {p.apiUsage.reduce((n,u)=>n+Number(u.costUsd),0).toFixed(4)} USD</p>
            {p.activityLogs.map(l=><p key={l.id} className="text-xs text-text-dim">{l.createdAt.toLocaleTimeString("tr-TR")} · {l.message}</p>)}
          </section>
        </aside>
      </div>
    </>}
  </div>;
}
