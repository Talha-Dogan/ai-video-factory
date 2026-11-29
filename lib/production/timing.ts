import {z} from "zod";
export const FPS=30;
export const alignment=z.object({characters:z.array(z.string()).min(1),character_start_times_seconds:z.array(z.number().nonnegative()),character_end_times_seconds:z.array(z.number().nonnegative())});
export function wordsFromAlignment(a:z.infer<typeof alignment>){
  const words:{word:string;startTimeSec:number;endTimeSec:number}[]=[];
  let word="",start=0,end=0;
  function flush(){if(word)words.push({word,startTimeSec:start,endTimeSec:end});word="";}
  if(a.characters.length!==a.character_start_times_seconds.length || a.characters.length!==a.character_end_times_seconds.length)throw new Error("Eksik zamanlama.");
  a.characters.forEach((c,i)=>{
    const from=a.character_start_times_seconds[i],to=a.character_end_times_seconds[i];
    if(to<from || (i>0 && from<a.character_start_times_seconds[i-1]))throw new Error("Geçersiz zamanlama.");
    if(!c.trim()){flush();return;}
    if(!word)start=from;word+=c;end=to;
  });
  flush();if(!words.length)throw new Error("Ses zamanlaması boş.");return words;
}
export function sceneBounds(weights:number[],frames:number){
  if(!weights.length || frames<weights.length || weights.some(w=>!Number.isFinite(w)||w<=0))throw new Error("Geçersiz sahne süreleri.");
  const sum=weights.reduce((a,b)=>a+b,0);let weight=0,last=0;
  return weights.map((w,i)=>{weight+=w;const startFrame=last;last=Math.min(frames-(weights.length-i-1),Math.max(last+1,Math.round(frames*weight/sum)));return {startFrame,endFrame:last};});
}

// Preserve the recorded word boundary when an editing-plan passage matches
// the approved narration. Revised passages use the plan's proportional timing.
export function alignedSceneBounds(plans:{approxDurationSec:number;narrationPassage:string}[],
  words:{word:string;startTimeSec:number}[],frames:number){
  const bounds=sceneBounds(plans.map(p=>p.approxDurationSec),frames);
  const token=(s:string)=>s.toLowerCase().replace(/[^a-z0-9’']/g,"");
  const tokens=words.map(w=>token(w.word));
  let cursor=0;
  for(let i=1;i<plans.length;i++){
    const phrase=plans[i].narrationPassage.split(/\s+/).map(token).filter(Boolean).slice(0,5);
    let boundary=bounds[i].startFrame;
    if(phrase.length){
      const found=tokens.findIndex((_,j)=>j>=cursor && phrase.every((v,k)=>tokens[j+k]===v));
      if(found>=0){boundary=Math.round(words[found].startTimeSec*FPS);cursor=found+phrase.length;}
    }
    boundary=Math.max(bounds[i-1].startFrame+1,Math.min(frames-(plans.length-i),boundary));
    bounds[i-1].endFrame=boundary;
    bounds[i].startFrame=boundary;
  }
  return bounds;
}
