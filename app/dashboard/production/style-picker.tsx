"use client";
import {useState} from "react";
import {motion} from "motion/react";
import {ANIMATE_STYLES,type AnimateStyleId} from "@/lib/production/animate-styles";
import {VIDEO_CATEGORIES,type VideoCategoryId} from "@/lib/production/video-categories";

const STYLE_HINTS: Record<AnimateStyleId,string> = {
  "cut-paper": "Sıcak, el işi kesik kağıt görünümü — genel anlatım için",
  math: "Eksenler, grafikler ve TeX formülleri — matematik/fizik konuları için",
  "three-d": "Gerçek WebGL 3B nesneler — makine, anatomi, uzay konuları için",
  isometric: "İzometrik kutular ve sahneler — mekân, atölye, iş akışı konuları için",
  crosshatch: "Siyah-beyaz tarama (hatching) ve gravür dokusu — baskı, tarih, el yazması konuları için",
  riso: "Risograph baskı dokusu, sınırlı canlı renk katmanları — poster ve grafik tasarım hissi için",
  sketchbook: "Kurşun kalem taslak çizimi, defter sayfası hissi — fikir/not defteri anlatımı için",
  pixel: "8-bit/16-bit piksel sanatı — oyun, retro teknoloji konuları için",
};

export function StylePicker({name, value, onChange, layoutId, disabled}:{name:string; value:AnimateStyleId; onChange:(id:AnimateStyleId)=>void; layoutId:string; disabled?:boolean}){
  const styles = ANIMATE_STYLES.filter(s=>s.available);
  return <div className={"space-y-2 transition-opacity "+(disabled?"opacity-60":"")}>
    <input type="hidden" name={name} value={value}/>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {styles.map(s=>{
        const active = s.id===value;
        return <button key={s.id} type="button" disabled={disabled} onClick={()=>onChange(s.id)}
          className={"relative rounded-lg border px-3 py-2 text-left text-sm transition-colors "+(active?"border-accent/60 text-text":"border-border text-text-dim ")+(disabled?"cursor-not-allowed":"hover:border-border-strong hover:text-text")}>
          {active && <motion.span layoutId={layoutId} className="absolute inset-0 -z-10 rounded-lg bg-accent/15" transition={{type:"spring",stiffness:500,damping:40}}/>}
          {s.label}
        </button>;
      })}
    </div>
    <motion.p key={value} initial={{opacity:0,y:-2}} animate={{opacity:1,y:0}} transition={{duration:0.15}} className="text-xs text-text-dim">
      {STYLE_HINTS[value]}
    </motion.p>
  </div>;
}

const CATEGORY_HINTS: Record<VideoCategoryId,string> = {
  documentary: "Gerçek olaylara dayalı, kancalı ve açılış-sonuç yapılı anlatım — varsayılan video türü",
  explainer: "Bir sistemi veya süreci adım adım anlatan eğitici içerik",
  "product-ad": "Tek bir hero ürünü öne çıkaran, premium ve sade kurgulu reklam",
  "brand-identity": "Logo ve marka dilini soyut biçimde anlatan marka animasyonu",
  "music-visual": "Anlatım yerine ritim ve sözlerle ilerleyen müzik/lyric video",
  "social-ad": "İlk saniyede kanca atan, hızlı kesimli dikey reklam",
  "title-sequence": "Atmosfer ve tipografi öncelikli, yavaş tempolu jenerik/başlık sekansı",
  "data-story": "Sayıları ve karşılaştırmaları somutlaştıran veri görselleştirme",
  narrative: "Kendi karakterleriyle özgün, şablon dışı bir kısa hikaye",
};

export function CategoryPicker({name, value, onChange, layoutId, disabled}:{name:string; value:VideoCategoryId; onChange:(id:VideoCategoryId)=>void; layoutId:string; disabled?:boolean}){
  return <div className={"space-y-2 transition-opacity "+(disabled?"opacity-60":"")}>
    <input type="hidden" name={name} value={value}/>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {VIDEO_CATEGORIES.map(c=>{
        const active = c.id===value;
        return <button key={c.id} type="button" disabled={disabled} onClick={()=>onChange(c.id)}
          className={"relative rounded-lg border px-3 py-2 text-left text-sm transition-colors "+(active?"border-accent/60 text-text":"border-border text-text-dim ")+(disabled?"cursor-not-allowed":"hover:border-border-strong hover:text-text")}>
          {active && <motion.span layoutId={layoutId} className="absolute inset-0 -z-10 rounded-lg bg-accent/15" transition={{type:"spring",stiffness:500,damping:40}}/>}
          {c.label}
        </button>;
      })}
    </div>
    <motion.p key={value} initial={{opacity:0,y:-2}} animate={{opacity:1,y:0}} transition={{duration:0.15}} className="text-xs text-text-dim">
      {CATEGORY_HINTS[value]}
    </motion.p>
  </div>;
}

export function Toggle({name, label, defaultChecked, onToggle}:{name:string; label:string; defaultChecked?:boolean; onToggle?:(checked:boolean)=>void}){
  const [checked, setChecked] = useState(defaultChecked ?? false);
  return <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-text">
    <span>{label}</span>
    <input type="hidden" name={name} value={checked?"true":"false"}/>
    <button type="button" role="switch" aria-checked={checked}
      onClick={()=>{const next=!checked; setChecked(next); onToggle?.(next);}}
      className={"relative h-5 w-9 shrink-0 rounded-full transition-colors "+(checked?"bg-accent":"bg-surface-2 border border-border")}>
      <motion.span layout transition={{type:"spring",stiffness:600,damping:35}}
        className="absolute top-0.5 h-4 w-4 rounded-full bg-accent-foreground shadow-sm"
        style={{left: checked ? "calc(100% - 1.125rem)" : "0.125rem"}}/>
    </button>
  </label>;
}
