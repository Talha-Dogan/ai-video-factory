"use client";
import {useActionState,useState} from "react";
import {motion} from "motion/react";
import {createProjectAction} from "./actions";
import {StylePicker,CategoryPicker,Toggle} from "./style-picker";
import {pickAutomaticStyle,type AnimateStyleId} from "@/lib/production/animate-styles";
import {DEFAULT_VIDEO_CATEGORY,type VideoCategoryId} from "@/lib/production/video-categories";

export function NewProjectForm(){
  const [message,action,pending]=useActionState(createProjectAction,"");
  const [topic,setTopic]=useState("");
  const [automatic,setAutomatic]=useState(true);
  const [style,setStyle]=useState<AnimateStyleId>("cut-paper");
  const [category,setCategory]=useState<VideoCategoryId>(DEFAULT_VIDEO_CATEGORY);
  const previewStyle = automatic ? (topic.trim() ? pickAutomaticStyle(topic,category) : "cut-paper") : style;
  return <form action={action} className="space-y-4">
    <label className="block">
      <span className="text-sm text-text-dim">Hangi konuda video istiyorsun?</span>
      <textarea name="topic" rows={2} required minLength={3} maxLength={200} value={topic} onChange={e=>setTopic(e.target.value)}
        placeholder="Örn. Örümcekler ağlarını nasıl örer?"
        className="mt-1 w-full rounded-md border border-border bg-surface-2 p-2 text-sm text-text outline-none transition-colors focus:border-accent"/>
    </label>
    <div className="space-y-2 rounded-lg border border-border bg-surface-2/50 p-3">
      <span className="text-sm text-text-dim">Video kategorisi</span>
      <CategoryPicker name="videoCategory" value={category} onChange={setCategory} layoutId="new-project-category"/>
    </div>
    <div className="space-y-3 rounded-lg border border-border bg-surface-2/50 p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-text-dim">Görsel stil</span>
        <Toggle name="automaticStyle" label="Otomatik seç" defaultChecked onToggle={setAutomatic}/>
      </div>
      <StylePicker name="style" value={previewStyle} layoutId="new-project-style" disabled={automatic}
        onChange={setStyle}/>
      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-3">
        <Toggle name="music" label="Prosedürel müzik"/>
        <Toggle name="captions" label="Altyazı" defaultChecked/>
      </div>
    </div>
    <motion.button whileHover={{scale:1.02}} whileTap={{scale:0.98}} disabled={pending}
      className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50">
      {pending?"Konsept ve senaryo üretiliyor…":"Konsept ve senaryo üret"}
    </motion.button>
    {message && <motion.p initial={{opacity:0}} animate={{opacity:1}} role="status" className="text-sm text-danger">{message}</motion.p>}
  </form>;
}
