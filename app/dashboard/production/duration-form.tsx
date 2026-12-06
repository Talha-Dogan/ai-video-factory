"use client";

import {useState} from "react";
import {motion} from "motion/react";
import {ProductionForm} from "./form";

export function DurationForm({id, initial, rewrite}: {id:string; initial:number; rewrite:boolean}) {
  const [seconds, setSeconds] = useState(initial === 60 ? 60 : 30);
  const pct = seconds === 60 ? 100 : 0;
  return <ProductionForm id={id} intent={rewrite ? "rewrite" : "content"}
    title={rewrite ? "Seçilen süreyle senaryoyu yeniden üret" : "Konsept ve İngilizce senaryo üret"}>
    <label className="block max-w-xs">
      <span className="text-sm text-text-dim">Video süresi · <motion.strong key={seconds} initial={{opacity:0}} animate={{opacity:1}} className="text-text">{seconds} saniye</motion.strong></span>
      <div className="relative mt-2 h-1.5 w-full rounded-full bg-surface-2">
        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-accent" animate={{width: pct+"%"}} transition={{type:"spring",stiffness:400,damping:30}}/>
        <input type="range" name="duration" min={30} max={60} step={30} value={seconds}
          aria-valuetext={seconds + " saniye"} onChange={event => setSeconds(Number(event.target.value))}
          className="absolute inset-0 h-1.5 w-full cursor-pointer appearance-none bg-transparent accent-accent"/>
      </div>
      <span className="mt-1.5 flex justify-between text-xs text-text-dim"><span>30 sn</span><span>60 sn</span></span>
    </label>
  </ProductionForm>;
}
