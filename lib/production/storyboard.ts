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
  return agent(projectId,"STORYBOARD","Create an editing plan as {shots:[{purpose,narrationPassage,visualDescription,environment,cameraAngle,cameraMovement,lighting,spec,seconds,characterRequirements,animationActions,captionSuggestions,soundEffectSuggestions}]; the four suggestion/requirement/action fields are arrays of strings}. Use 2-12 shots in narration order. Divide the concept duration among shots; seconds positive. Each shot's spec is ONE of three kinds, chosen by what the shot is actually about: "+
  "(1) {kind:\"abstract\",objects (1-8 of sphere,cube,ring,cone),layout (orbit,sequence,layers),movement (orbit,push,pan),material (ceramic,metal,glass),lighting (cool,warm,neutral)} — stylized geometric diagram, the default for anything not covered by (2)/(3). "+
  "(2) {kind:\"anatomy\",part (human,brain,heart),mood (calm,distressed,focused),movement,lighting} — use ONLY when the shot is genuinely about a human body, the brain/mind, or the heart/cardiovascular system. "+
  "(3) {kind:\"molecule\",name (water,methane,carbon-dioxide,benzene),movement,lighting} — use ONLY when the shot is genuinely about one of these exact four molecules; never invent or substitute a different molecule's name, pick \"abstract\" instead if none of the four truly fits. "+
  "Prefer (2)/(3) over (1) whenever they genuinely match the shot's subject — they render far more convincingly — but never force a mismatched fit.",{narration:narration,concept:concept},z.object({shots:z.array(nativeShot).min(2).max(12)}));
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
