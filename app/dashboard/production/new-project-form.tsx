"use client";
import {useActionState,useState} from "react";
import {createProjectAction} from "./actions";
import {ANIMATE_STYLES} from "@/lib/production/animate-styles";
export function NewProjectForm({animateEnabled}:{animateEnabled:boolean}){
  const [message,action,pending]=useActionState(createProjectAction,"");
  const [engine,setEngine]=useState<"NATIVE"|"ANIMATE">("NATIVE");
  const [automatic,setAutomatic]=useState(true);
  return <form action={action} className="space-y-3">
    <label className="block">
      <span className="text-sm text-text-dim">Hangi konuda video istiyorsun?</span>
      <textarea name="topic" rows={2} required minLength={3} maxLength={200}
        placeholder="Örn. Örümcekler ağlarını nasıl örer?"
        className="mt-1 w-full rounded-md border border-border bg-surface-2 p-2 text-sm text-text outline-none focus:border-accent"/>
    </label>
    {animateEnabled && <div className="space-y-2">
      <span className="text-sm text-text-dim">Video üretim motoru</span>
      <input type="hidden" name="engine" value={engine}/>
      <div className="inline-flex rounded-full border border-border p-1 text-sm">
        <button type="button" onClick={()=>setEngine("NATIVE")}
          className={"rounded-full px-3 py-1 transition-colors "+(engine==="NATIVE"?"bg-accent text-accent-foreground":"text-text-dim hover:text-text")}>Native Engine</button>
        <button type="button" onClick={()=>setEngine("ANIMATE")}
          className={"rounded-full px-3 py-1 transition-colors "+(engine==="ANIMATE"?"bg-accent text-accent-foreground":"text-text-dim hover:text-text")}>Animate Engine</button>
      </div>
      {engine==="ANIMATE" && <details className="rounded-md border border-border bg-surface-2 p-3 text-sm" open>
        <summary className="cursor-pointer text-text-dim">Animate ayarları</summary>
        <div className="mt-2 space-y-2">
          <label className="flex items-center gap-2 text-text">
            <input type="checkbox" name="automaticStyle" value="true" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/>
            Stili otomatik seç
          </label>
          {!automatic && <label className="block">
            <span className="text-sm text-text-dim">Animasyon stili</span>
            <select name="style" className="mt-1 w-full rounded-md border border-border bg-surface p-2 text-sm text-text outline-none focus:border-accent">
              {ANIMATE_STYLES.filter(s=>s.available).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>}
          <label className="flex items-center gap-2 text-text"><input type="checkbox" name="music" value="true"/> Prosedürel müzik</label>
          <label className="flex items-center gap-2 text-text"><input type="checkbox" name="captions" value="true" defaultChecked/> Altyazı</label>
        </div>
      </details>}
    </div>}
    <button disabled={pending} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50">
      {pending?"Konsept ve senaryo üretiliyor…":"Konsept ve senaryo üret"}
    </button>
    {message && <p role="status" className="text-sm text-danger">{message}</p>}
  </form>;
}
