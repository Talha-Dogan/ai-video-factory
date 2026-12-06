"use client";
import {useEffect,useRef,useState} from "react";
import {Film,X} from "lucide-react";
export function Modal({title,close,children,className,initialFocus}:{title:string;close:()=>void;children:React.ReactNode;className?:string;initialFocus?:string}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();if(initialFocus)el.querySelector<HTMLElement>(initialFocus)?.focus();return ()=>el.close()},[initialFocus]);
 return <dialog className={className} ref={ref} aria-label={title} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}><div className="stack"><div className="line"><h2>{title}</h2><button aria-label="Kapat" onClick={close}><X/></button></div>{children}</div></dialog>
}
export function Cover({urls=[]}:{urls?:string[]}){
 const id=urls.map(u=>u.match(/^https?:\/\/(?:(?:www\.)?youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/)?.[1]).find(Boolean);
 const [failed,set]=useState("");
 return <span className="cover" aria-hidden>{id&&failed!==id?
 // eslint-disable-next-line @next/next/no-img-element
 <img loading="lazy" referrerPolicy="no-referrer" alt="" src={"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"} onError={()=>set(id)}/>:<Film/>}</span>
}
const labels:Record<string,string>={QUEUED:"Sırada",PENDING:"Bekliyor",SELECTED:"Seçildi",SAVED:"Kaydedildi",REJECTED:"Reddedildi",RUNNING:"İşleniyor",COMPLETED:"Tamamlandı",FAILED:"Hata",CANCELLED:"İptal",RESEARCHING:"Araştırılıyor",SCRIPT_REVIEW:"Senaryo onayı",VOICE_GENERATING:"Ses aşaması",AUDIO_ANALYZING:"Ses analizi",RENDERING:"İşleniyor",REVIEW_REQUIRED:"İnceleme",SUCCESS:"Başarılı",UNTESTED:"Test edilmedi",OFF:"Pasif",TREND_SCANNING:"Taranıyor",TREND_ANALYSIS:"Analiz",TOPIC_SELECTION:"Konu seçimi",CONCEPT_GENERATING:"Konsept",STORYBOARD_BUILDING:"Kurgu",SCENE_SPEC_GENERATING:"Sahne planı",SCENE_RENDERING:"Sahne üretimi",TIMELINE_BUILDING:"Zamanlama",QUALITY_CHECK:"Kalite kontrolü",ARCHIVED:"Arşiv",INFO:"Bilgi",WARN:"Uyarı",ERROR:"Hata"};
export function Badge({value}:{value:string}){return <span className={"badge "+value}>{labels[value]??value}</span>}

