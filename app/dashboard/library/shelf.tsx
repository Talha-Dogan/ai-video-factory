"use client";
import {useState,useSyncExternalStore,useRef,useEffect} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Ellipsis,Grid2X2,List,Play,X,Download} from "lucide-react";
import {Cover,Modal} from "@/components/dashboard/ui";
type Video={id:string;project:string;title:string;urls:string[];date:string;duration:number;size:number};
const media=(id:string)=>"/api/production/media/"+id;
const clock=(n:number)=>Math.floor(Math.round(n)/60)+":"+String(Math.round(n)%60).padStart(2,"0");
const query="(max-width: 1100px)";
function subscribe(cb:()=>void){const m=matchMedia(query);m.addEventListener("change",cb);return ()=>m.removeEventListener("change",cb)}
function Poster({v}:{v:Video}){
 const ref=useRef<HTMLSpanElement>(null),[visible,set]=useState(false),[failed,fail]=useState(false);
 useEffect(()=>{const io=new IntersectionObserver(([entry])=>set(entry.isIntersecting));io.observe(ref.current!);return ()=>io.disconnect()},[]);
 return <span ref={ref} className="poster"><Cover urls={v.urls}/>{visible&&!failed&&v.size>0&&<video style={{opacity:0}} onLoadedData={e=>{e.currentTarget.style.opacity="1"}} muted playsInline preload="metadata" aria-hidden src={media(v.id)+"#t="+Math.min(2,v.duration/3)} onError={()=>fail(true)}/>}</span>
}
function Player({v}:{v:Video}){
 const [failed,set]=useState(!v.size);
 return <div className="stack">{failed?<div role="alert">Video dosyası bulunamadı veya oynatılamadı. <button onClick={()=>set(false)}>Yeniden dene</button></div>:<video controls playsInline preload="metadata" aria-label={v.title} src={media(v.id)} onError={()=>set(true)}/>}
 <h2>{v.title}</h2><p className="sub">MP4 · {clock(v.duration)} · {(v.size/1048576).toLocaleString("tr",{maximumFractionDigits:2})} MB · {new Date(v.date).toLocaleString("tr")}</p>
 {!failed&&<a className="btn primary" download href={media(v.id)+"?download"}><Download/>MP4 indir</a>}<Link className="btn" href={"/dashboard/production?project="+v.project}>Projeyi aç</Link></div>
}
export function Shelf({rows}:{rows:Video[]}){
 const params=useSearchParams(),get=(k:string)=>params.get(k)||"";
 function change(k:string,v:string){const p=new URLSearchParams(location.search);if(v)p.set(k,v);else p.delete(k);history.replaceState(null,"",location.pathname+"?"+p)}
 const small=useSyncExternalStore(subscribe,()=>matchMedia(query).matches,()=>false);
 const list=get("view")==="list",items=rows.filter(v=>(!get("project")||get("project")===v.project)&&v.title.toLocaleLowerCase("tr").includes(get("q").trim().toLocaleLowerCase("tr")));
 if(get("sort")==="old")items.reverse();if(get("sort")==="title")items.sort((a,b)=>a.title.localeCompare(b.title,"tr"));
 const [menu,show]=useState<Video>();
 const v=items.find(x=>x.id===get("video"))??(!small&&!get("video")?items.find(x=>x.size):undefined),close=()=>change("video","closed");
 const player=v&&<Player key={v.id} v={v}/>;
 return <div className="stack"><div className="line"><h1>Video Kütüphanesi</h1><Link className="btn primary" href="/dashboard/production">Projelerim →</Link></div>
 <div className="wrap"><input type="search" aria-label="Video ara" placeholder="Video ara…" value={get("q")} onChange={e=>change("q",e.target.value)}/><select aria-label="Proje" value={get("project")} onChange={e=>change("project",e.target.value)}><option value="">Tüm projeler</option>{Array.from(new Map(rows.map(x=>[x.project,x.title]))).map(([id,t])=><option key={id} value={id}>{t}</option>)}</select><select aria-label="Sıralama" value={get("sort")} onChange={e=>change("sort",e.target.value)}><option value="">En yeni</option><option value="old">En eski</option><option value="title">Başlık</option></select><span className="grow"/><button aria-label="Izgara" aria-pressed={!list} onClick={()=>change("view","")}><Grid2X2/></button><button aria-label="Liste" aria-pressed={list} onClick={()=>change("view","list")}><List/></button></div>
 <small>{items.length} video · Önizleme yoksa proje kapağı gösterilir</small>
 <div className={v?"split":""}><div className={list?"stack listMode":"shelf"}>{!items.length&&<p className="box">{rows.length?"Eşleşme yok. Aramayı veya proje filtresini değiştir.":"Henüz video yok. Projelerim bölümünden ilk MP4’ünü üret."}</p>}
 {items.map(x=><div className="movieWrap" key={x.id}><button className="movie" aria-pressed={v?.id===x.id} onClick={()=>change("video",x.id)}><span className="heroPic"><Poster v={x}/>{x.size>0?<Play className="play"/>:<span className="tag">Dosya eksik</span>}<span className="time">{clock(x.duration)}</span></span><span><strong className="two">{x.title}</strong><small>{new Date(x.date).toLocaleDateString("tr")} · MP4</small></span></button><button className="more" aria-label={x.title+" işlemleri"} onClick={()=>show(x)}><Ellipsis/></button></div>)}</div>
 {v&&(small?<Modal title="Video ayrıntıları" close={close}>{player}</Modal>:<aside className="box stack"><div className="line"><h2>Önizleme</h2><button aria-label="Kapat" onClick={close}><X/></button></div>{player}</aside>)}</div>{menu&&<Modal title={menu.title} close={()=>show(undefined)}><button onClick={()=>{change("video",menu.id);show(undefined)}}>Ayrıntıları aç</button>{menu.size>0&&<a download href={media(menu.id)+"?download"}>MP4 indir</a>}<Link href={"/dashboard/production?project="+menu.project}>Projeyi aç</Link></Modal>}</div>
}


