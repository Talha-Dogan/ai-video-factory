import type {timeline} from "@/lib/production/timeline";

type Timeline = Awaited<ReturnType<typeof timeline>>;
type Segment = {start:number;end:number;label:string};

function Track({name,segments,frames,color}:{name:string;segments:Segment[];frames:number;color:string}){
  return <div className="grid grid-cols-[5rem_1fr] items-center gap-2">
    <span className="text-text-dim">{name}</span>
    <div className="relative h-7 overflow-hidden rounded-md bg-surface-2">
      {segments.map((s,i)=><span key={i} title={s.label} aria-label={s.label}
        className="absolute inset-y-1 overflow-hidden rounded-sm border-r border-surface-2 px-1 text-text"
        style={{left:100*s.start/frames+"%",width:100*(s.end-s.start)/frames+"%",backgroundColor:color}}>{s.label}</span>)}
    </div>
  </div>;
}

export function Tracks({timeline:t}:{timeline:Timeline}){
  return <section className="space-y-1.5 text-xs" aria-label="Zaman çizelgesi">
    <p className="text-text-dim">{(t.frames/t.fps).toFixed(1)} sn · {t.fps} kare/sn</p>
    <Track name="Sahneler" frames={t.frames} color="#38546b" segments={t.scenes.map((s,i)=>({...s,label:(i+1)+". "+s.title}))}/>
    <Track name="Ses" frames={t.frames} color="#3c6151" segments={[{start:0,end:t.frames,label:"ElevenLabs anlatımı"}]}/>
    <Track name="Altyazılar" frames={t.frames} color="#745837" segments={t.captions.map(c=>({...c,label:c.text}))}/>
  </section>;
}
