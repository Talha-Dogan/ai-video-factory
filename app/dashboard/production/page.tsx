import Link from "next/link";
import {db} from "@/lib/db";
import {requireUser} from "@/lib/auth/current-user";
import {PageHeader} from "@/components/dashboard/page-header";
import {Panel} from "@/components/dashboard/panel";
import {Badge} from "@/components/dashboard/badge";
import {ProductionForm} from "./form";
import {RenderRefresh} from "./refresh";
import {DurationForm} from "./duration-form";
import {NewProjectForm} from "./new-project-form";
import {RestyleForm} from "./restyle-form";
import {StoryboardPreview,RenderProgress,VideoPlaceholder} from "./storyboard-preview";
import {ANIMATE_STYLES} from "@/lib/production/animate-styles";
import {animateEngineOptions} from "@/lib/production/animate-snapshot";
import {VIDEO_CATEGORIES} from "@/lib/production/video-categories";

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
  const projects=await db.project.findMany({
    where:{userId:user.id}, orderBy:{createdAt:"desc"},
    select:{
      id:true, title:true, status:true,
      generatedVideos:{orderBy:{createdAt:"desc"},take:1,select:{id:true,durationSec:true}},
      videoConcepts:{orderBy:{createdAt:"desc"},take:1,select:{approxDurationSec:true}},
    },
  });
  const id=mode==="new"?undefined:project??projects[0]?.id;
  const p=id?await db.project.findFirst({where:{id,userId:user.id},include:{researchSources:true,factualClaims:true,videoConcepts:{orderBy:{createdAt:"desc"},take:1},scripts:{orderBy:{createdAt:"desc"},take:1,include:{versions:{orderBy:{versionNumber:"desc"},take:1},storyboards:{orderBy:{createdAt:"desc"},take:1,include:{scenePlans:{orderBy:{orderIndex:"asc"}}}}}},audioAssets:{orderBy:{createdAt:"desc"},take:1},renderJobs:{orderBy:{queuedAt:"desc"},take:5},generatedVideos:{orderBy:{createdAt:"desc"},take:5},activityLogs:{orderBy:{createdAt:"desc"},take:12},apiUsage:true}}):null;
  const idea=p?.videoConcepts[0],script=p?.scripts[0],audio=p?.audioAssets[0];
  const shots=script?.storyboards[0]?.scenePlans ?? [];
  const readyForRender=!!(p && audio);
  const currentOptions=p?animateEngineOptions.parse(p.engineOptions ?? {}):undefined;
  const styleLabel=currentOptions && ANIMATE_STYLES.find(s=>s.id===currentOptions.style)?.label;
  const categoryLabel=currentOptions && VIDEO_CATEGORIES.find(c=>c.id===currentOptions.videoCategory)?.label;
  const activeJob=p?.status==="RENDERING"?p.renderJobs[0]:undefined;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageHeader title="Proje üretimi"/>
      <nav className="flex flex-wrap gap-2">
        {p && <Link href="/dashboard/production?mode=new" className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90">Yeni video</Link>}
      </nav>
    </div>
    {!p?<Panel as="section" className="max-w-xl space-y-3">
      <h2 className={sectionLabel}>Yeni video</h2><NewProjectForm/>
      <p className="text-sm text-text-dim">veya <Link className="text-accent hover:underline" href="/dashboard/trends">Trend Keşfi’nde</Link> AI&apos;ın bulduğu bir konu seçin.</p></Panel>:<>
      <RenderRefresh active={p.status==="RENDERING"}/>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr_320px]">
        {/* Sol: sıradaki adım */}
        <Panel as="aside" className="space-y-3 lg:max-h-[75vh] lg:overflow-y-auto">
          <div>
            <h2 className="font-semibold text-text">{p.title}</h2>
            <div className="mt-1.5 flex items-center gap-1.5">
              <Badge tone={projectStatusTone(p.status)}>{p.status}</Badge>
              {categoryLabel && <Badge tone="neutral">{categoryLabel}</Badge>}
              {styleLabel && <Badge tone="neutral">{styleLabel}</Badge>}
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
          {readyForRender && ["COMPLETED","REVIEW_REQUIRED"].includes(p.status) &&
            <ProductionForm id={p.id} intent="render" title="1080 × 1920 MP4 üret"/>}
          {readyForRender && ["COMPLETED","REVIEW_REQUIRED"].includes(p.status) &&
            <RestyleForm id={p.id} initial={currentOptions?.style ?? "cut-paper"}/>}
        </Panel>
        {/* Orta: sahne */}
        <Panel as="section" className="flex flex-col items-center">
          {activeJob?<RenderProgress progress={activeJob.progress} status={activeJob.status}/>
          :shots.length?<StoryboardPreview shots={shots}/>
          :<div className="flex w-full flex-col items-center space-y-3 text-center">
            {idea?<><h3 className="font-semibold text-text">{idea.englishTitle}</h3><p className="text-sm text-text-dim">{idea.openingHook}</p><p className="text-sm text-text-dim">{idea.mainAngle}</p><p className="text-sm text-text-dim">{idea.visualApproach}</p><p className="text-sm text-text-dim">{idea.finalReveal}</p></>
              :<VideoPlaceholder label="Konsept hazırlanıyor…"/>}
            {script && <p className="mt-3 text-sm text-text">{script.versions[0]?.narrationText}</p>}
          </div>}
          {readyForRender && audio && <div className="mt-3 flex flex-col items-center gap-1">
            <audio aria-label="Proje seslendirmesi" controls preload="metadata" src={"/api/production/media/"+audio.id+"?type=audio"}/>
            <a className="text-sm text-accent hover:underline" href={"/api/production/media/"+audio.id+"?type=audio&download"}>Sesi indir (MP3)</a>
          </div>}
        </Panel>
        {/* Sağ: kaynaklar, kurgu planı, geçmiş */}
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
    {projects.length>0 && <section aria-label="Geçmiş videolar" className="min-w-0 space-y-2 lg:ml-[316px]">
      <h2 className={sectionLabel}>Geçmiş videolar</h2>
      <nav aria-label="Video projeleri" className="flex snap-x gap-2 overflow-x-auto px-1 pt-1 pb-3">
        {projects.map(item=>{
          const video=item.generatedVideos[0];
          const seconds=Math.round(video?.durationSec ?? item.videoConcepts[0]?.approxDurationSec ?? 0);
          const selected=item.id===p?.id;
          const hue=Array.from(item.id).reduce((n,c)=>n+c.charCodeAt(0),0)%360;
          return <Link key={item.id} href={"/dashboard/production?project="+item.id}
            prefetch={false} aria-current={selected?"page":undefined} title={item.title}
            className={"group relative isolate aspect-[9/16] w-28 shrink-0 snap-start overflow-hidden rounded-xl border transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent "+
              (selected?"border-accent ring-1 ring-accent":"border-border")}
            style={{background:`radial-gradient(circle at 65% 32%, hsl(${hue} 84% 84%) 0 13%, transparent 14%), linear-gradient(155deg, hsl(${hue} 46% 26%), hsl(${(hue+45)%360} 60% 58%) 50%, #10151b 51%)`}}>
            {video && <video aria-hidden muted playsInline preload="metadata" src={"/api/production/media/"+video.id+"#t=0.1"}
              className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"/>}
            <span className="absolute inset-0 bg-gradient-to-t from-black via-black/25 to-transparent"/>
            {seconds>0 && <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-xs text-white tabular-nums">
              <span className="sr-only">{video?"Süre":"Hedef süre"} </span>
              {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}
            </span>}
            <span className="absolute inset-x-0 bottom-0 space-y-1 p-2 text-white">
              <span className="line-clamp-3 text-xs leading-4 font-semibold break-words">{item.title}</span>
              <span className="block truncate text-[10px] text-white/85">{video?"MP4":item.status}</span>
            </span>
          </Link>;
        })}
      </nav>
    </section>}
  </div>;
}
