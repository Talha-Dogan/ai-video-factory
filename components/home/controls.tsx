"use client";
import Link from "next/link";
import {useRef, useState} from "react";
import {ArrowRight, ArrowUpRight, Compass, Menu, PenLine, Play, X} from "lucide-react";
import {film, links, type SampleFilm} from "./content";

export function MobileNav({href, label}: {href:string; label:string}) {
  const [open,setOpen]=useState(false);
  const toggle=useRef<HTMLButtonElement>(null);
  function close(){setOpen(false); toggle.current?.focus();}
  return <div className="mobileNav" onKeyDown={e=>{if(open && e.key==="Escape")close();}}>
    <button ref={toggle} aria-label={open?"Menüyü kapat":"Menüyü aç"} aria-expanded={open} aria-controls="mobil-menu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    {open && <nav id="mobil-menu" aria-label="Mobil menü">{links.map(([name,to])=><a key={to} onClick={close} href={to}>{name}</a>)}<Link href={href}>{label}</Link></nav>}
  </div>;
}

export function StartPanel(){
  const [trend,setTrend]=useState(false);
  const [idea,setIdea]=useState("");
  return <div className="startPanel">
    <div className="switcher" role="group" aria-label="Başlangıç yöntemi">
      <button aria-pressed={!trend} onClick={()=>setTrend(false)}><PenLine size={17}/> Fikrimi yaz</button>
      <button aria-pressed={trend} onClick={()=>setTrend(true)}><Compass size={17}/> Trendlerden konu bul</button>
    </div>
    {trend?<div className="entry"><p>Henüz bir fikrin yoksa gündemdeki konulara bak, ilgini çekeni seç.</p><a className="action" href="/dashboard/trends">Trendleri keşfet <ArrowRight size={18}/></a></div>:
    <div className="entry"><label className="sr-only" htmlFor="video-fikri">Video fikrin</label><textarea id="video-fikri" rows={2} placeholder={film.similarIdea} value={idea} onChange={e=>setIdea(e.target.value)}/><a className="action" href="#akis">Örnek akışı gör <ArrowRight size={18}/></a></div>}
  </div>;
}

export function FilmPlayer({sample}:{sample:SampleFilm}){
  const [started,setStarted]=useState(false);
  const [failed,setFailed]=useState(false);
  return <figure className="filmCard" id="ornek">
    <div className="filmFrame" style={{backgroundImage:'url('+sample.poster+')'}}>
      {sample.src && !failed && started ? <video autoPlay controls playsInline preload="metadata" poster={sample.poster} src={sample.src} aria-label={sample.title} onError={()=>setFailed(true)}>
        {sample.captions && <track default kind="captions" srcLang={sample.language} label="Altyazı" src={sample.captions}/>}
      </video>:<div className="filmFace">
        <span className="filmTag">Örnek video</span>
        <div><h2>{sample.title}</h2>{sample.src && !failed?<button onClick={()=>setStarted(true)}><Play size={16} fill="currentColor"/> Örneği izle</button>:<p role="status">{failed?"Video şu anda yüklenemedi.":"İlk örnek video burada yayınlanacak."}</p>}</div>
      </div>}
    </div><figcaption><ArrowUpRight size={16}/> {sample.idea?"Bu videonun çıkış fikri":"Benzer bir fikir dene"}</figcaption><p>{sample.idea??sample.similarIdea}</p>
  </figure>;
}
