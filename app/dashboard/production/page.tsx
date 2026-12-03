import Link from "next/link";
import {db} from "@/lib/db";
import {requireUser} from "@/lib/auth/current-user";
import {PageHeader} from "@/components/dashboard/page-header";
import {Panel} from "@/components/dashboard/panel";
import {Badge} from "@/components/dashboard/badge";
import {ProductionForm} from "./form";
import {timeline} from "@/lib/production/timeline";
import {RenderRefresh} from "./refresh";
import {DurationForm} from "./duration-form";
import {NewProjectForm} from "./new-project-form";
import {Tracks} from "./tracks";
import {ANIMATE_ENGINE_ENABLED} from "@/lib/feature-flags";

function projectStatusTone(status: string): "success" | "danger" | "warning" | "accent" {
  if (status === "COMPLETED") return "success";
  if (status === "FAILED" || status === "CANCELLED") return "danger";
  if (status.includes("REVIEW")) return "warning";
  return "accent";
}

function renderJobTone(status: string): "success" | "danger" | "accent" | "neutral" {
  if (status === "COMPLETED") return "success";
  if (status === "FAILED" || status === "CANCELLED") return "danger";
  if (status === "RUNNING") return "accent";
  return "neutral";
}

const sectionLabel = "text-xs font-semibold uppercase tracking-wide text-text-dim";

export default async function ProductionPage({searchParams}:{searchParams:Promise<{project?:string;mode?:string}>}){
  const user=await requireUser(),{project,mode}=await searchParams;
  const projects=await db.project.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},select:{id:true,title:true}});
  const id=mode==="new"?undefined:project??projects[0]?.id;
  const p=id?await db.project.findFirst({where:{id,userId:user.id},include:{researchSources:true,factualClaims:true,videoConcepts:{orderBy:{createdAt:"desc"},take:1},scripts:{orderBy:{createdAt:"desc"},take:1,include:{versions:{orderBy:{versionNumber:"desc"},take:1},storyboards:{orderBy:{createdAt:"desc"},take:1,include:{scenePlans:{orderBy:{orderIndex:"asc"}}}}}},audioAssets:{orderBy:{createdAt:"desc"},take:1},renderJobs:{orderBy:{queuedAt:"desc"},take:5},generatedVideos:{orderBy:{createdAt:"desc"},take:5},activityLogs:{orderBy:{createdAt:"desc"},take:12},apiUsage:true}}):null;
  const idea=p?.videoConcepts[0],script=p?.scripts[0],audio=p?.audioAssets[0];
  const t=p && audio && p.engine==="NATIVE"?await timeline(p.id):null;
  const animateReady=!!(p && audio && p.engine==="ANIMATE");
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageHeader title="Proje üretimi"/>
      <nav className="flex flex-wrap gap-2">
        {p && <Link href="/dashboard/production?mode=new" className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90">Yeni video</Link>}
        {projects.map(s=>
        <Link key={s.id} href={"/dashboard/production?project="+s.id}
          className={"rounded-full border px-3 py-1 text-sm transition-colors "+(s.id===p?.id?"border-border-strong bg-surface-2 text-text":"border-border text-text-dim hover:border-border-strong hover:text-text")}>
          {s.title}
        </Link>)}</nav>
    </div>
    {!p?<Panel as="section" className="max-w-xl space-y-3">
      <h2 className={sectionLabel}>Yeni video</h2><NewProjectForm animateEnabled={ANIMATE_ENGINE_ENABLED}/>
      <p className="text-sm text-text-dim">veya <Link className="text-accent hover:underline" href="/dashboard/trends">Trend Keşfi’nde</Link> AI&apos;ın bulduğu bir konu seçin.</p></Panel>:<>
      <RenderRefresh active={p.status==="RENDERING"}/>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr_320px]">
        {/* Sol: sıradaki adım */}
        <Panel as="aside" className="space-y-3 lg:max-h-[75vh] lg:overflow-y-auto">
          <div>
            <h2 className="font-semibold text-text">{p.title}</h2>
            <div className="mt-1.5 flex items-center gap-1.5">
              <Badge tone={projectStatusTone(p.status)}>{p.status}</Badge>
              <span className="text-xs text-text-dim">{p.engine==="ANIMATE"?"Animate Engine":"Native Engine"}</span>
            </div>
          </div>
          {((!idea && ["QUEUED","RESEARCHING"].includes(p.status)) || ["SCRIPT_REVIEW","VOICE_GENERATING"].includes(p.status)) &&
            <DurationForm key={p.id + (idea?.id ?? "")} id={p.id} initial={idea?.approxDurationSec ?? 30} rewrite={!!idea}/>}
          {p.status==="SCRIPT_REVIEW" && script &&
            <ProductionForm id={p.id} intent="approve" title="Senaryoyu onayla">
              <textarea name="narration" rows={6} className="w-full rounded-md border border-border bg-surface-2 p-2 text-sm text-text outline-none focus:border-accent" defaultValue={script.versions[0]?.narrationText}/>
            </ProductionForm>}
          {(p.status==="VOICE_GENERATING" || p.status==="AUDIO_ANALYZING") && <div className="space-y-2">
            <ProductionForm id={p.id} intent="recording" title="Roger MP3 kaydını kullan"/>
            <ProductionForm id={p.id} intent="voice" title="ElevenLabs ile seslendir"/>
            <Link className="block text-sm text-accent hover:underline" href="/dashboard/settings">Ses ve Voice ID ayarları</Link>
          </div>}
          {(t||animateReady) && ["COMPLETED","REVIEW_REQUIRED"].includes(p.status) &&
            <ProductionForm id={p.id} intent="render" title="1080 × 1920 MP4 üret"/>}
        </Panel>
        {/* Orta: sahne */}
        <Panel as="section" className="flex flex-col items-center">
          {t?<>
            <div className="mx-auto aspect-[9/16] max-h-[70vh] w-full max-w-[320px] overflow-hidden rounded-xl border border-border bg-black">
              <iframe key={p.updatedAt.toISOString()} title="Remotion önizleme" className="h-full w-full" src={"/api/production/preview/"+p.id}/>
            </div>
            <div className="mt-4 w-full"><Tracks timeline={t}/></div>
          </>:<div className="w-full space-y-3 text-center">
            {idea?<><h3 className="font-semibold text-text">{idea.englishTitle}</h3><p className="text-sm text-text-dim">{idea.openingHook}</p><p className="text-sm text-text-dim">{idea.mainAngle}</p><p className="text-sm text-text-dim">{idea.visualApproach}</p><p className="text-sm text-text-dim">{idea.finalReveal}</p></>
              :<p className="text-text-dim">Konsept hazırlanıyor…</p>}
            {script && <p className="mt-3 text-sm text-text">{script.versions[0]?.narrationText}</p>}
          </div>}
          {(t||animateReady) && audio && <div className="mt-3 flex flex-col items-center gap-1">
            <audio aria-label="Proje seslendirmesi" controls preload="metadata" src={"/api/production/media/"+audio.id+"?type=audio"}/>
            <a className="text-sm text-accent hover:underline" href={"/api/production/media/"+audio.id+"?type=audio&download"}>Sesi indir (MP3)</a>
          </div>}
        </Panel>
        {/* Sağ: kaynaklar, kurgu planı, sahneler/altyazılar, geçmiş */}
        <aside className="space-y-4 lg:max-h-[75vh] lg:overflow-y-auto">
          {(p.researchSources.length>0 || p.factualClaims.length>0) && <Panel as="section" className="space-y-2">
            <h2 className={sectionLabel}>Kaynaklar</h2>
            {p.researchSources.map(s=><a className="block text-sm text-accent hover:underline" key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
            {p.factualClaims.map(c=><p key={c.id} className="text-sm text-text-dim">{c.claim} · {c.confidenceLevel}</p>)}
          </Panel>}
          {script && <Panel as="section" className="space-y-2">
            <h2 className={sectionLabel}>Kurgu planı</h2>
            <ol className="space-y-1 text-sm text-text-dim">{script.storyboards.flatMap(b=>b.scenePlans).map(s=>
              <li key={s.id}>{s.orderIndex+1}. {s.purpose} · {s.approxDurationSec} sn · {s.visualDescription}</li>)}</ol>
          </Panel>}
          {t && <Panel as="section" className="space-y-2">
            <h2 className={sectionLabel}>Sahneler ve altyazılar</h2>
            {t.scenes.map((s,i)=><details key={s.id} className="rounded-md border border-border bg-surface-2 p-2">
              <summary className="cursor-pointer text-sm text-text">{i+1}. {s.title} · {s.start}–{s.end} kare</summary>
              <p className="mt-2 text-sm text-text-dim">{s.description}</p>
              <ProductionForm id={p.id} intent="edit" title="Düzenlemeyi kaydet">
                <input type="hidden" name="scene" value={s.id}/>
                {i<t.scenes.length-1 && <label className="block text-xs text-text-dim">Bitiş karesi <input className="mt-1 w-full rounded-md border border-border bg-surface px-2 py-1 text-sm text-text" name="end" type="number" min={s.start+1} max={t.scenes[i+1].end-1} defaultValue={s.end}/></label>}
                {t.captions.filter(c=>c.start>=s.start&&c.start<s.end).map(c=><label key={c.id} className="block text-xs text-text-dim">{c.start}–{c.end} <input className="mt-1 w-full rounded-md border border-border bg-surface px-2 py-1 text-sm text-text" name={"caption-"+c.id} defaultValue={c.text}/></label>)}
              </ProductionForm>
              <ProductionForm id={p.id} intent="regenerate" title="Sahneyi yeniden üret"><input type="hidden" name="scene" value={s.id}/></ProductionForm>
            </details>)}
          </Panel>}
          <Panel as="section" className="space-y-2">
            <h2 className={sectionLabel}>Üretim geçmişi</h2>
            {p.renderJobs.map(j=><p key={j.id} className="flex items-center gap-2 text-sm text-text-dim"><Badge tone={renderJobTone(j.status)}>{j.status}</Badge> %{j.progress} {j.errorMessage}</p>)}
            {p.generatedVideos.map(v=><div key={v.id} className="space-y-1"><video controls className="max-h-60 w-full rounded-lg" src={"/api/production/media/"+v.id}/><a className="block text-sm text-accent hover:underline" href={"/api/production/media/"+v.id+"?download"}>MP4 indir</a></div>)}
            <p className="text-sm text-text-dim">Kaydedilen API maliyeti: {p.apiUsage.reduce((n,u)=>n+Number(u.costUsd),0).toFixed(4)} USD</p>
            <div className="space-y-1 border-t border-border pt-2">
              {p.activityLogs.map(l=><p key={l.id} className="text-xs text-text-dim">{l.createdAt.toLocaleTimeString("tr-TR")} · {l.message}</p>)}
            </div>
          </Panel>
        </aside>
      </div>
    </>}
  </div>;
}
