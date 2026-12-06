"use client";
import {useState} from "react";
import Link from "next/link";
import {ArrowRight,Ellipsis,Plus} from "lucide-react";
import {Badge,Cover,Modal} from "./ui";
type Project={id:string;title:string;status:string;updatedAt:Date;trendCandidate:{sourceUrls:string[]}|null;videoConcepts:{approxDurationSec:number}[];renderJobs:{progress:number;status:string}[]};
export function Projects({rows,all=false,heading="Videolarım"}:{rows:Project[];all?:boolean;heading?:string}){
 const [q,set]=useState(""),[chosen,open]=useState<Project>();
 const filtered=rows.filter(p=>p.title.toLocaleLowerCase("tr").includes(q.trim().toLocaleLowerCase("tr")));
 const url=(id:string)=>"/dashboard/production?project="+id;
 return <section className="box"><div className="line">{all?<><h1>{heading}</h1><Link className="btn primary" href="/dashboard/overview#video-prompt"><Plus/>Yeni video</Link><input id="search" type="search" aria-label="Proje ara" placeholder="Projelerde ara" value={q} onChange={e=>set(e.target.value)}/></>:<><h2>Son projeler</h2><Link className="link" href="/dashboard/production">Tümünü gör <ArrowRight/></Link></>}</div>
 {!filtered.length&&<p className="row">{rows.length?"Eşleşen proje yok.":<Link className="link" href="/dashboard/trends">İlk projen için bir konu keşfet <ArrowRight/></Link>}</p>}
 {filtered.map(p=><div key={p.id} className="row"><Cover urls={p.trendCandidate?.sourceUrls}/><Link className="grow" href={url(p.id)}><strong className="two">{p.title}</strong><small>{new Date(p.updatedAt).toLocaleDateString("tr-TR")}{p.videoConcepts[0]&&" · Hedef "+p.videoConcepts[0].approxDurationSec+" sn"}</small></Link><div><Badge value={p.status}/>{p.renderJobs[0]?.status==="RUNNING"&&<progress aria-label="Render" max="100" value={p.renderJobs[0].progress}/>}</div><button aria-label={p.title+" işlemleri"} onClick={()=>open(p)}><Ellipsis/></button></div>)}
 {chosen&&<Modal title={chosen.title} close={()=>open(undefined)}><Link className="btn primary" href={url(chosen.id)}>Projeyi aç</Link><Link href={"/dashboard/library?project="+chosen.id}>Proje videoları</Link><Link href="/dashboard/renders">Render kuyruğu</Link></Modal>}</section>
}
