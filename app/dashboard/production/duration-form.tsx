"use client";

import {useState} from "react";
import {ProductionForm} from "./form";

export function DurationForm({id, initial, rewrite}: {id:string; initial:number; rewrite:boolean}) {
  const [seconds, setSeconds] = useState(initial === 60 ? 60 : 30);
  return <ProductionForm id={id} intent={rewrite ? "rewrite" : "content"}
    title={rewrite ? "Seçilen süreyle senaryoyu yeniden üret" : "Konsept ve İngilizce senaryo üret"}>
    <label className="block max-w-xs">
      <span className="text-sm text-text-dim">Video süresi · <strong className="text-text">{seconds} saniye</strong></span>
      <input type="range" name="duration" min={30} max={60} step={30} value={seconds}
        aria-valuetext={seconds + " saniye"} onChange={event => setSeconds(Number(event.target.value))}
        className="block w-full accent-accent"/>
      <span className="flex justify-between text-xs text-text-dim"><span>30 sn</span><span>60 sn</span></span>
    </label>
  </ProductionForm>;
}
