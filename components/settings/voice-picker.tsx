"use client";
import {useState,useTransition} from "react";
import {listVoices} from "@/lib/production/voice-list";

export function VoicePicker({initial}:{initial:string}){
  const [value,setValue]=useState(initial);
  const [voices,setVoices]=useState<{voice_id:string;name:string}[]>([]);
  const [message,setMessage]=useState("");
  const [pending,start]=useTransition();
  return <div className="space-y-2">
    <label className="block text-xs text-text-dim">Voice ID
      <input name="voiceId" value={value} onChange={e=>setValue(e.target.value)} className="mt-1 block w-full rounded-md border border-border bg-surface-2 p-2 text-sm text-text outline-none focus:border-accent"/>
    </label>
    <button type="button" disabled={pending} className="text-xs text-accent hover:underline disabled:opacity-50" onClick={()=>start(async()=>{
      const result=await listVoices();
      setVoices(result.voices??[]);setMessage(result.error??(result.voices?.length?"":"Ses bulunamadı."));
    })}>{pending?"Yükleniyor…":"Hesabımdaki sesleri listele"}</button>
    {voices.length>0 && <select aria-label="ElevenLabs sesi" className="block w-full rounded-md border border-border bg-surface-2 p-2 text-sm text-text" value={value} onChange={e=>setValue(e.target.value)}>
      <option value="">Ses seçin</option>{voices.map(v=><option key={v.voice_id} value={v.voice_id}>{v.name}</option>)}
    </select>}
    <span role="status" className="text-xs text-text-dim">{message}</span>
  </div>;
}
