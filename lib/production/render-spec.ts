import {z} from "zod";
import {sceneSpec} from "./scene-spec";
import {outputFrames, OUTPUT_FPS} from "../../render/cut.mjs";

const frame=z.number().int().nonnegative();
const range={start:frame,end:frame};

export function assertRenderOutput(
  meta: { width: number; height: number; duration: number },
  cutDuration: 30 | 60,
) {
  const expectedSeconds = outputFrames(cutDuration) / OUTPUT_FPS;
  if (meta.width !== 1080 || meta.height !== 1920 || Math.abs(meta.duration - expectedSeconds) > 0.1) {
    throw new Error("Çözünürlük veya süre kalite kontrolü başarısız.");
  }
}

export const renderSnapshot=z.object({
  audioFile:z.string().regex(/^[a-zA-Z0-9_-]+\.mp3$/),
  duration:z.union([z.literal(30),z.literal(60)]).default(30),
  frames:z.number().int().positive(),
  fps:z.literal(30),
  captions:z.array(z.object({...range,text:z.string().trim().min(1)})).min(1),
  scenes:z.array(z.object({...range,title:z.string().trim().min(1),spec:sceneSpec})).min(1),
}).superRefine((s,ctx)=>{
  let end=0;
  for(const shot of s.scenes){
    if(shot.start!==end || shot.end<=shot.start)ctx.addIssue({code:"custom",message:"Sahne süreleri ardışık olmalı."});
    end=shot.end;
  }
  if(end!==s.frames)ctx.addIssue({code:"custom",message:"Sahneler ses süresini karşılamıyor."});
  end=0;
  for(const caption of s.captions){
    if(caption.start<end || caption.end<=caption.start || caption.end>s.frames)ctx.addIssue({code:"custom",message:"Altyazı zamanları çakışıyor veya ses süresini aşıyor."});
    end=caption.end;
  }
});
