"use client";
import {useState} from "react";

export function AudioPlayer({id}:{id:string}){
  const [failed,setFailed]=useState(false);
  const src="/api/production/media/"+id+"?type=audio";
  if(failed)return <div role="alert">Ses dosyası açılamadı. <button onClick={()=>setFailed(false)}>Tekrar dene</button></div>;
  return <>
    <audio controls preload="metadata" aria-label="Proje seslendirmesi" src={src} onError={()=>setFailed(true)}/>
    <a className="link" href={src+"&download"}>Sesi indir</a>
  </>;
}
