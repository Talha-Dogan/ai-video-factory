"use client";
import {useEffect,useState} from "react";
import {Pause, Play} from "lucide-react";
import {film} from "./content";

const ratios=[["9 / 16","9:16 Dikey"],["16 / 9","16:9 Yatay"],["1 / 1","1:1 Kare"]];
const end=10;
export function Studio(){
  const [ratio,setRatio]=useState(ratios[0][0]);
  const [time,setTime]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [caption,setCaption]=useState(true);
  useEffect(()=>{
    if(!playing)return;
    const started=performance.now();
    const timer=setTimeout(()=>{
      const next=Math.min(end,time+(performance.now()-started)/1000);
      setTime(next);
      if(next===end)setPlaying(false);
    },80);
    return ()=>clearTimeout(timer);
  },[playing,time]);
  const active=playing && time<end;
  const line=time<5?"Karın içinde bir Sibirya kurdu.":"Kürkü karda nasıl görünür?";
  return <section className="studio" id="studyo"><div className="studioHead"><div><h2>Stüdyo önizlemesi</h2><p>Kadrajı değiştir, sahne yazısını aç ve zaman çizelgesinde gezin.</p></div><span>Arayüz demosu</span></div>
    <div className="desk"><div className="stage"><div className="crop" style={{aspectRatio:ratio,height:ratio==="16 / 9"?"auto":"100%",width:ratio==="16 / 9"?"min(100%, 490px)":"auto"}}>
      <div className="photo" style={{backgroundImage:'url('+film.poster+')',transform:'scale('+(1+time/60)+')'}}/>{caption&&<span>{line}</span>}</div></div>
    <div className="tools"><fieldset><legend>Kadraj</legend>{ratios.map(([v,label])=><button key={v} aria-pressed={ratio===v} onClick={()=>setRatio(v)}>{ratio===v?"✓ ":""}{label}</button>)}</fieldset>
    <label><input type="checkbox" checked={caption} onChange={e=>setCaption(e.target.checked)}/> Sahne yazısı</label>
    <button onClick={()=>{if(time>=end)setTime(0);setPlaying(!active)}}>{active?<Pause size={16}/>:<Play size={16}/>} {active?"Duraklat":"Oynat"}</button></div>
    <div className="timeline"><label htmlFor="konum">Konum <span>00:{String(Math.floor(time)).padStart(2,"0")} / 00:10</span></label><input id="konum" type="range" min="0" max={end} step=".1" value={time} onChange={e=>setTime(Number(e.target.value))}/>
    <div className="lanes"><div>Görüntü</div><div>{caption?"Sahne yazısı":"Sahne yazısı kapalı"}</div><i style={{left:time*10+"%"}}/></div></div></div>
  </section>;
}
