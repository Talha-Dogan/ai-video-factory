import {primitives,readDirection} from "./scene-spec";
import {db} from "@/lib/db";
import {FPS} from "./timing";

export async function timeline(projectId:string){
  const [audio,scenes]=await Promise.all([
    db.audioAsset.findFirst({where:{projectId,filePath:{not:null}},orderBy:{createdAt:"desc"},include:{script:{select:{videoConcept:{select:{approxDurationSec:true}}}},captionSegments:{orderBy:{groupIndex:"asc"}}}}),
    db.scene.findMany({where:{projectId},orderBy:{sceneIndex:"asc"},include:{scenePlan:true}}),
  ]);
  if(!audio?.filePath || !audio.durationSec || !scenes.length)throw new Error("Önce seslendirmeyi tamamlayın.");
  const frames=Math.ceil(audio.durationSec*FPS);
  if(scenes[0].startFrame!==0 || scenes.at(-1)!.endFrame!==frames || scenes.some((s,i)=>s.endFrame<=s.startFrame || i>0 && scenes[i-1].endFrame!==s.startFrame))throw new Error("Sahne zaman çizelgesinde boşluk var.");
  return {duration:audio.script?.videoConcept?.approxDurationSec === 60 ? 60 : 30,frames,fps:FPS,audioId:audio.id,audioFile:audio.filePath,scenes:scenes.map(s=>({id:s.id,start:s.startFrame,end:s.endFrame,title:s.scenePlan?.purpose ?? "",description:s.scenePlan?.visualDescription ?? "",...readDirection(s.camera),objects:primitives.parse(s.objects)})), captions:audio.captionSegments.map(c=>({id:c.id,start:c.startFrame,end:c.endFrame,text:c.text}))};
}
