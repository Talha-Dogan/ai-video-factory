import {z} from "zod";
import {sceneSpec} from "./scene-spec";
import {agent} from "./agent";
const text=z.string().trim().min(1).max(4000);
// shortcut: some free models write spec.primitives instead of spec.objects; alias it so a minor field-name slip doesn't fail the whole plan.
const specLenient=z.preprocess(v=>{
  if(v&&typeof v==="object"&&!("objects" in v)&&"primitives" in (v as Record<string,unknown>)){
    const {primitives,...rest}=v as Record<string,unknown>;
    return {...rest,objects:primitives};
  }
  return v;
},sceneSpec);
const animateSpec=z.object({}).passthrough();
const shotFor=(spec:z.ZodType)=>z.object({characterRequirements:z.array(text),animationActions:z.array(text),captionSuggestions:z.array(text),soundEffectSuggestions:z.array(text),purpose:text,narrationPassage:text,visualDescription:text,environment:text,cameraAngle:text,cameraMovement:text,lighting:text,spec,seconds:z.number().positive().max(90)});
const nativeShot=shotFor(specLenient), animateShot=shotFor(animateSpec);
export async function planStoryboard(projectId:string,narration:string,concept:unknown,engine:"NATIVE"|"ANIMATE"="NATIVE"){
  if(engine==="ANIMATE")return agent(projectId,"STORYBOARD","Create an editing plan as {shots:[{purpose,narrationPassage,visualDescription,environment,cameraAngle,cameraMovement,lighting,spec,seconds,characterRequirements,animationActions,captionSuggestions,soundEffectSuggestions}]; the four suggestion/requirement/action fields are arrays of strings}. Use 2-12 shots in narration order. spec is an empty object ({}). Divide the concept duration among shots; seconds positive. visualDescription, environment, cameraAngle, cameraMovement and lighting should describe a short procedural-animation beat (shapes, composition, camera move, mood) a visual artist could draw by hand — a later step turns this into code.",{narration:narration,concept:concept},z.object({shots:z.array(animateShot).min(2).max(12)}));
  return agent(projectId,"STORYBOARD","Create an editing plan as {shots:[{purpose,narrationPassage,visualDescription,environment,cameraAngle,cameraMovement,lighting,spec,seconds,characterRequirements,animationActions,captionSuggestions,soundEffectSuggestions}]; the four suggestion/requirement/action fields are arrays of strings}. Use 2-12 shots in narration order. spec contains objects (an array of 1-8 values from sphere,cube,ring,cone), layout (orbit,sequence,layers), movement (orbit,push,pan), material (ceramic,metal,glass) and lighting (cool,warm,neutral). The key for the shape array must be named exactly \"objects\". Divide the concept duration among shots; seconds positive. Plan stylized educational diagrams using those shapes.",{narration:narration,concept:concept},z.object({shots:z.array(nativeShot).min(2).max(12)}));
}
export function createPlans(shots:(z.infer<typeof nativeShot>|z.infer<typeof animateShot>)[],duration:30|60){
  const total=shots.reduce((sum,s)=>sum+s.seconds,0);
  let cumulative=0,previous=0;
  const seconds=shots.map((s,i)=>{
    cumulative+=s.seconds;
    const end=Math.max(previous+1,Math.min(duration-(shots.length-i-1),Math.round(duration*cumulative/total)));
    const length=end-previous;
    previous=end;
    return length;
  });
  return shots.map((s,i)=>({sceneKey:"shot-"+(i+1),orderIndex:i,purpose:s.purpose,narrationPassage:s.narrationPassage,visualDescription:s.visualDescription,mainObjects:s.spec as object,environment:s.environment,cameraAngle:s.cameraAngle,cameraMovement:s.cameraMovement,lighting:s.lighting,animationActions:s.animationActions,captionSuggestions:s.captionSuggestions,characterRequirements:s.characterRequirements,soundEffectSuggestions:s.soundEffectSuggestions,approxDurationSec:seconds[i]}));
}
