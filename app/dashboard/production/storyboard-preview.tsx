"use client";
import {motion} from "motion/react";

export interface StoryboardShot {
  id: string;
  purpose: string;
  visualDescription: string;
  approxDurationSec: number;
}

export function StoryboardPreview({shots}:{shots:StoryboardShot[]}){
  const total = shots.reduce((n,s)=>n+s.approxDurationSec,0) || 1;
  return <div className="w-full space-y-2">
    {shots.map((s,i)=>
      <motion.div key={s.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:0.25,delay:i*0.05}}
        className="rounded-lg border border-border bg-surface-2 p-3 text-left">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-text">{i+1}. {s.purpose}</p>
          <span className="shrink-0 text-xs text-text-dim">{s.approxDurationSec.toFixed(0)} sn</span>
        </div>
        <p className="mt-1 text-xs text-text-dim">{s.visualDescription}</p>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface">
          <motion.div className="h-full rounded-full bg-accent/50" initial={{width:0}} animate={{width:(100*s.approxDurationSec/total)+"%"}} transition={{duration:0.4,delay:i*0.05}}/>
        </div>
      </motion.div>)}
  </div>;
}

export function Spinner({className=""}:{className?:string}){
  return <div className={"animate-spin rounded-full border-2 border-border border-t-accent "+className}/>;
}

export function VideoPlaceholder({label}:{label:string}){
  return <div className="flex aspect-[9/16] w-full max-w-[220px] flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface-2">
    <Spinner className="h-8 w-8"/>
    <p className="px-4 text-center text-sm text-text-dim">{label}</p>
  </div>;
}

export function RenderProgress({progress, status}:{progress:number; status:string}){
  return <div className="w-full space-y-3 text-center">
    <VideoPlaceholder label={"Video render ediliyor… %"+progress}/>
    <div className="flex items-center justify-center gap-2 text-sm text-text">
      <motion.span className="h-2 w-2 rounded-full bg-accent" animate={{opacity:[1,0.3,1]}} transition={{duration:1.2,repeat:Infinity}}/>
      Video render ediliyor…
    </div>
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
      <motion.div className="h-full rounded-full bg-accent" animate={{width:progress+"%"}} transition={{type:"spring",stiffness:120,damping:20}}/>
    </div>
    <p className="text-xs text-text-dim">%{progress} · {status}</p>
  </div>;
}
