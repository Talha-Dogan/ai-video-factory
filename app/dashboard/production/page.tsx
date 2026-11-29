import Link from "next/link";
import {db} from "@/lib/db";
import {requireUser} from "@/lib/auth/current-user";
import {PageHeader} from "@/components/dashboard/page-header";
import {ProductionForm} from "./form";
import {timeline} from "@/lib/production/timeline";
import {RenderRefresh} from "./refresh";
import {DurationForm} from "./duration-form";
import {Tracks} from "./tracks";
const panel="rounded-lg border border-border bg-surface p-5 space-y-3";
export default async function ProductionPage({searchParams}:{searchParams:Promise<{project?:string}>}){
  const user=await requireUser(),{project}=await searchParams;
  const projects=await db.project.findMany({where:{userId:user.id},orderBy:{createdAt:"desc"},select:{id:true,title:true}});
  const id=project??projects[0]?.id;
  const p=id?await db.project.findFirst({where:{id,userId:user.id},include:{researchSources:true,factualClaims:true,videoConcepts:{orderBy:{createdAt:"desc"},take:1},scripts:{orderBy:{createdAt:"desc"},take:1,include:{versions:{orderBy:{versionNumber:"desc"},take:1},storyboards:{orderBy:{createdAt:"desc"},take:1,include:{scenePlans:{orderBy:{orderIndex:"asc"}}}}}},audioAssets:{orderBy:{createdAt:"desc"},take:1},renderJobs:{orderBy:{queuedAt:"desc"},take:5},generatedVideos:{orderBy:{createdAt:"desc"},take:5},activityLogs:{orderBy:{createdAt:"desc"},take:12},apiUsage:true}}):null;
  const idea=p?.videoConcepts[0],script=p?.scripts[0],audio=p?.audioAssets[0];
  const t=p && audio?await timeline(p.id):null;
  return <main className="space-y-5"><PageHeader title="Proje üretimi"/>
    <nav className="flex flex-wrap gap-4">{projects.map(s=><Link className="text-accent underline" key={s.id} href={"/dashboard/production?project="+s.id}>{s.title}</Link>)}</nav>
    {!p?<p>Trend Keşfi’nde bir konu seçin.</p>:<>
      <RenderRefresh active={p.status==="RENDERING"}/>
      <section className={panel}><h2>{p.title}</h2>
        {((!idea && ["QUEUED","RESEARCHING"].includes(p.status)) || ["SCRIPT_REVIEW","VOICE_GENERATING"].includes(p.status)) &&
          <DurationForm key={p.id + (idea?.id ?? "")} id={p.id} initial={idea?.approxDurationSec ?? 30} rewrite={!!idea}/>}
        {idea && <><h3>{idea.englishTitle}</h3><p>{idea.openingHook}</p><p>{idea.mainAngle}</p><p>{idea.visualApproach}</p><p>{idea.finalReveal}</p></>}
        {p.researchSources.map(s=><a className="block text-accent underline" key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}
        {p.factualClaims.map(c=><p key={c.id}>{c.claim} · {c.confidenceLevel}</p>)}
      </section>
      {script && <section className={panel}><h2>Senaryo ve kurgu planı</h2>
        {p.status==="SCRIPT_REVIEW"?<ProductionForm id={p.id} intent="approve" title="Senaryoyu onayla"><textarea name="narration" rows={7} className="w-full bg-bg p-2" defaultValue={script.versions[0]?.narrationText}/></ProductionForm>:<p>{script.versions[0]?.narrationText}</p>}
        <ol>{script.storyboards.flatMap(b=>b.scenePlans).map(s=><li key={s.id}>{s.orderIndex+1}. {s.purpose} · {s.approxDurationSec} sn · {s.visualDescription}</li>)}</ol></section>}
      {(p.status==="VOICE_GENERATING" || p.status==="AUDIO_ANALYZING") && <section className={panel}><ProductionForm id={p.id} intent="recording" title="Roger MP3 kaydını kullan"/><ProductionForm id={p.id} intent="voice" title="ElevenLabs ile seslendir"/><Link href="/dashboard/settings">Ses ve Voice ID ayarları</Link></section>}
      {audio && <section className={panel}><audio controls src={"/api/production/media/"+audio.id+"?type=audio"}/><a href={"/api/production/media/"+audio.id+"?type=audio&download"}>Sesi indir</a></section>}
      {t && <section className={panel}><h2>Video editörü</h2><iframe key={p.updatedAt.toISOString()} title="Remotion önizleme" className="h-[520px] w-full" src={"/api/production/preview/"+p.id}/>
        <Tracks timeline={t}/>
        {t.scenes.map((s,i)=><details key={s.id}><summary>{i+1}. {s.title} · {s.start}–{s.end} kare</summary><p>{s.description}</p>
          <ProductionForm id={p.id} intent="edit" title="Düzenlemeyi kaydet"><input type="hidden" name="scene" value={s.id}/>
          {i<t.scenes.length-1 && <label>Bitiş karesi <input className="bg-bg" name="end" type="number" min={s.start+1} max={t.scenes[i+1].end-1} defaultValue={s.end}/></label>}
          {t.captions.filter(c=>c.start>=s.start&&c.start<s.end).map(c=><label key={c.id} className="block">{c.start}–{c.end} <input className="bg-bg" name={"caption-"+c.id} defaultValue={c.text}/></label>)}</ProductionForm>
          <ProductionForm id={p.id} intent="regenerate" title="Sahneyi yeniden üret"><input type="hidden" name="scene" value={s.id}/></ProductionForm>
        </details>)}
        {["COMPLETED","REVIEW_REQUIRED"].includes(p.status)&&<ProductionForm id={p.id} intent="render" title="1080 × 1920 MP4 üret"/>}</section>}
      <section className={panel}><h2>Üretim geçmişi</h2>
        {p.renderJobs.map(j=><p key={j.id}>{j.status} · %{j.progress} {j.errorMessage}</p>)}
        {p.generatedVideos.map(v=><div key={v.id}><video controls className="max-h-96" src={"/api/production/media/"+v.id}/><a href={"/api/production/media/"+v.id+"?download"}>MP4 indir</a></div>)}
        <p>Kaydedilen API maliyeti: {p.apiUsage.reduce((n,u)=>n+Number(u.costUsd),0).toFixed(4)} USD</p>
        {p.activityLogs.map(l=><p key={l.id}>{l.createdAt.toLocaleTimeString("tr-TR")} · {l.message}</p>)}</section>
    </>}</main>;
}
