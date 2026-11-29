"use client";
import {useState,useTransition} from "react";
import {listVoices} from "@/lib/production/voice-list";

export function VoicePicker({initial}:{initial:string}){
  const [value,setValue]=useState(initial);
  const [voices,setVoices]=useState<{voice_id:string;name:string}[]>([]);
  const [message,setMessage]=useState("");
  const [pending,start]=useTransition();
  return <div className="space-y-2">
    <label className="block text-xs">Voice ID
      <input name="voiceId" value={value} onChange={e=>setValue(e.target.value)} className="block w-full rounded border border-border bg-surface-2 p-2"/>
    </label>
    <button type="button" disabled={pending} className="text-xs text-accent" onClick={()=>start(async()=>{
      const result=await listVoices();
      setVoices(result.voices??[]);setMessage(result.error??(result.voices?.length?"":"Ses bulunamadı."));
    })}>{pending?"Yükleniyor…":"Hesabımdaki sesleri listele"}</button>
    {voices.length>0 && <select aria-label="ElevenLabs sesi" className="block w-full bg-surface-2" value={value} onChange={e=>setValue(e.target.value)}>
      <option value="">Ses seçin</option>{voices.map(v=><option key={v.voice_id} value={v.voice_id}>{v.name}</option>)}
    </select>}
    <span role="status" className="text-xs">{message}</span>
  </div>;
}
