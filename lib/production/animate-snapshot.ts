import {z} from "zod";
import {db} from "@/lib/db";
import {alignedSceneBounds,FPS} from "./timing";
import {pickAutomaticStyle} from "./animate-styles";

export const animateEngineOptions=z.object({
  style:z.enum(["cut-paper","math","three-d","isometric"]).default("cut-paper"),
  automaticStyle:z.boolean().default(true),
  music:z.boolean().default(false),
  captions:z.boolean().default(true),
});
export type AnimateEngineOptions=z.infer<typeof animateEngineOptions>;

const shotOut=z.object({key:z.string(),title:z.string(),narrationPassage:z.string(),visualDescription:z.string(),environment:z.string(),cameraAngle:z.string(),cameraMovement:z.string(),lighting:z.string(),t0:z.number().nonnegative(),t1:z.number().positive()});
export const animateSnapshot=z.object({
  engine:z.literal("ANIMATE"),
  style:z.enum(["cut-paper","math","three-d","isometric"]),
  music:z.boolean(),
  captions:z.boolean(),
  audioFile:z.string().regex(/^[a-zA-Z0-9_-]+\.mp3$/),
  durationSec:z.number().positive(),
  topic:z.string(),
  shots:z.array(shotOut).min(1),
  narration:z.array(z.object({t0:z.number().nonnegative(),t1:z.number().positive(),text:z.string()})),
}).superRefine((s,ctx)=>{
  let end=0;
  for(const shot of s.shots){
    if(shot.t0<end-1e-6 || shot.t1<=shot.t0)ctx.addIssue({code:"custom",message:"Sahne süreleri ardışık olmalı."});
    end=shot.t1;
  }
});
export type AnimateSnapshot=z.infer<typeof animateSnapshot>;

export async function buildAnimateSnapshot(projectId:string):Promise<AnimateSnapshot>{
  const project=await db.project.findUniqueOrThrow({where:{id:projectId}});
  const options=animateEngineOptions.parse(project.engineOptions ?? {});
  const audio=await db.audioAsset.findFirst({where:{projectId,filePath:{not:null}},orderBy:{createdAt:"desc"},include:{
    wordAlignments:{orderBy:{startTimeSec:"asc"}},
    captionSegments:{orderBy:{groupIndex:"asc"}},
    script:{select:{storyboards:{orderBy:{createdAt:"desc"},take:1,include:{scenePlans:{orderBy:{orderIndex:"asc"}}}}}},
  }});
  const plans=audio?.script?.storyboards[0]?.scenePlans;
  if(!audio?.filePath || !audio.durationSec || !plans?.length)throw new Error("Önce seslendirmeyi tamamlayın.");
  const frames=Math.ceil(audio.durationSec*FPS);
  const words=audio.wordAlignments.map(w=>({word:w.word,startTimeSec:w.startTimeSec,endTimeSec:w.endTimeSec}));
  const bounds=alignedSceneBounds(plans,words,frames);
  const style=options.automaticStyle?pickAutomaticStyle(project.topic):options.style;
  return animateSnapshot.parse({
    engine:"ANIMATE",style,music:options.music,captions:options.captions,
    audioFile:audio.filePath,durationSec:audio.durationSec,topic:project.topic,
    shots:plans.map((p,i)=>({key:"shot"+(i+1),title:p.purpose,narrationPassage:p.narrationPassage,visualDescription:p.visualDescription,environment:p.environment,cameraAngle:p.cameraAngle,cameraMovement:p.cameraMovement,lighting:p.lighting,t0:bounds[i].startFrame/FPS,t1:bounds[i].endFrame/FPS})),
    narration:audio.captionSegments.map(c=>({t0:c.startFrame/FPS,t1:c.endFrame/FPS,text:c.text})),
  });
}
