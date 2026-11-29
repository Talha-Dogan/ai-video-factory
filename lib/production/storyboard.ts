import {z} from "zod";
import {sceneSpec} from "./scene-spec";
import {agent} from "./agent";
const text=z.string().trim().min(1).max(4000);
const shot=z.object({characterRequirements:z.array(text),animationActions:z.array(text),captionSuggestions:z.array(text),soundEffectSuggestions:z.array(text),purpose:text,narrationPassage:text,visualDescription:text,environment:text,cameraAngle:text,cameraMovement:text,lighting:text,spec:sceneSpec,seconds:z.number().positive().max(90)});
export async function planStoryboard(projectId:string,narration:string,concept:unknown){
  return agent(projectId,"STORYBOARD","Create an editing plan as {shots:[{purpose,narrationPassage,visualDescription,environment,cameraAngle,cameraMovement,lighting,spec,seconds,characterRequirements,animationActions,captionSuggestions,soundEffectSuggestions}]; the four suggestion/requirement/action fields are arrays of strings}. Use 2-12 shots in narration order. spec contains objects (an array of sphere,cube,ring,cone), layout (orbit,sequence,layers), movement (orbit,push,pan), material (ceramic,metal,glass) and lighting (cool,warm,neutral). Divide the concept duration among shots; seconds positive. Plan stylized educational diagrams using those primitives.",{narration:narration,concept:concept},z.object({shots:z.array(shot).min(2).max(12)}));
}
export function createPlans(shots:z.infer<typeof shot>[],duration:30|60){
  const total=shots.reduce((sum,s)=>sum+s.seconds,0);
  let cumulative=0,previous=0;
  const seconds=shots.map((s,i)=>{
    cumulative+=s.seconds;
    const end=Math.max(previous+1,Math.min(duration-(shots.length-i-1),Math.round(duration*cumulative/total)));
    const length=end-previous;
    previous=end;
    return length;
  });
  return shots.map((s,i)=>({sceneKey:"shot-"+(i+1),orderIndex:i,purpose:s.purpose,narrationPassage:s.narrationPassage,visualDescription:s.visualDescription,mainObjects:s.spec,environment:s.environment,cameraAngle:s.cameraAngle,cameraMovement:s.cameraMovement,lighting:s.lighting,animationActions:s.animationActions,captionSuggestions:s.captionSuggestions,characterRequirements:s.characterRequirements,soundEffectSuggestions:s.soundEffectSuggestions,approxDurationSec:seconds[i]}));
}
