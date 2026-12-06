"use client";
import {useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Radar,TrendingUp,Eye} from "lucide-react";
import {categories} from "@/lib/trends/sources";
import {Badge,Cover,Modal} from "@/components/dashboard/ui";
type Item={id:string;urls:string[];title:string;topic:string;reason:string;category:string;platform:string;publisher:string;views:number|null;score:number;date:string;status:string;actions:React.ReactNode;detail:React.ReactNode};
const number=(n:number)=>n.toLocaleString("tr",{maximumFractionDigits:1});
export function Explorer({rows,scan,stamp,summary}:{rows:Item[];scan:React.ReactNode;stamp:string;summary:string}){
 const params=useSearchParams(),get=(k:string)=>params.get(k)||"";
 const [id,open]=useState(get("scan")?"scan":""),[when,setWhen]=useState(stamp);
 if(when!==stamp){setWhen(stamp);open("")}
 function change(k:string,v:string){const p=new URLSearchParams(location.search);p.delete("scan");if(v)p.set(k,v);else p.delete(k);history.replaceState(null,"",location.pathname+(k&&p.size?"?"+p:""))}
 const close=()=>{open("");if(get("scan"))change("scan","")};
 const selected=rows.find(x=>x.id===id),q=get("q").trim().toLocaleLowerCase("tr");
 const filtered=rows.filter(x=>(!get("cat")||x.category===get("cat"))&&(!get("platform")||x.platform===get("platform"))&&(!get("state")||x.status===get("state"))&&(!get("from")||new Date(x.date)>=new Date(get("from")+"T00:00:00"))&&[x.title,x.topic,x.publisher].join(" ").toLocaleLowerCase("tr").includes(q));
 const ranked=[...filtered].sort((a,b)=>b.score-a.score);
 function select(k:string,label:string,opts:Record<string,string>){return <select aria-label={label} value={get(k)} onChange={e=>change(k,e.target.value)}><option value="">{label}</option>{Object.entries(opts).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>}
 return <div className="stack"><div className="line"><h1>Trend Keşfi</h1><button className="primary" onClick={()=>open("scan")}><Radar/>Yeni tarama</button></div>
 <div className="split"><div className="stack"><div className="wrap"><input className="grow" type="search" aria-label="Konu veya kanal ara" placeholder="Konu veya kanal ara…" value={get("q")} onChange={e=>change("q",e.target.value)}/>{select("platform","Kaynak",{YOUTUBE:"YouTube",WEB_SEARCH:"Brave"})}{select("state","Durum",{PENDING:"Bekliyor",SAVED:"Kaydedildi",SELECTED:"Seçildi",REJECTED:"Reddedildi"})}{select("sort","En yeni",{score:"En yüksek puan"})}<details><summary>Tarih</summary><label>Başlangıç <input type="date" value={get("from")} onChange={e=>change("from",e.target.value)}/></label></details><button onClick={()=>change("","")}>Temizle</button></div>
 <div className="strip">{Object.entries({"":"Tümü",...categories}).map(([v,t])=><button key={v} aria-pressed={get("cat")===v} onClick={()=>change("cat",v)}>{t}</button>)}</div>
 <small role="status">{filtered.length} / {rows.length} aday · Son 250 kayıt {stamp&&" · "+new Date(stamp).toLocaleString("tr")+" · "+summary} <Link className="link" href="/dashboard/settings#WEB_SEARCH">Kaynak ayarları</Link></small>
 {!filtered.length&&<p className="box">{rows.length?"Filtrelerle eşleşen aday yok.":"İlk konularını bulmak için yeni tarama başlat."}</p>}
 <div className="tiles">{(get("sort")==="score"?ranked:filtered).map(x=><article className="tile" key={x.id}><button className="heroPic" aria-label={x.title+" ayrıntıları"} onClick={()=>open(x.id)}><Cover urls={x.urls}/><span className="tag">{categories[x.category]||x.platform}</span><span className="score" style={{background:"conic-gradient(#987cff "+Math.min(100,Math.max(0,x.score))+"%,#393747 0)"}}><b>{number(x.score)}<small>/100</small></b></span></button>
 <div className="inside"><div className="line"><small>{x.platform==="YOUTUBE"?"YouTube":"Web"} · {new Date(x.date).toLocaleDateString("tr")}</small><Badge value={x.status}/></div><h3><button className="plain two" onClick={()=>open(x.id)}>{x.title}</button></h3><p className="sub two">{x.reason}</p><small className="wrap"><Eye/>{x.views==null?"Veri yok":number(x.views)} · {x.publisher}</small><button className="plain link" onClick={()=>open(x.id)}>Puan ve kaynaklar →</button>{x.actions}</div></article>)}</div></div>
 <aside className="box ranking"><details open><summary><TrendingUp className="tint inline"/> En yüksek puanlar</summary><small>Filtrelenen adaylar · İlk 5</small>{ranked.slice(0,5).map((x,i)=><button className="row plain" key={x.id} onClick={()=>open(x.id)}><b className="tint">{i+1}</b><Cover urls={x.urls}/><span className="grow"><span className="two">{x.title}</span><progress max={100} value={x.score}/></span>{number(x.score)}</button>)}</details></aside></div>
 {id==="scan"&&<Modal title="Kaynakları tara" close={close}>{scan}</Modal>}
 {selected&&<Modal title="Konu ayrıntıları" close={close}>{selected.actions}{selected.detail}</Modal>}</div>
}


