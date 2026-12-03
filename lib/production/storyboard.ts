import {z} from "zod";
import {sceneSpec} from "./scene-spec";
import {agent} from "./agent";
import {skillContext} from "./skills";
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
  const kit=await skillContext("STORYBOARD",{engine});
  if(engine==="ANIMATE")return agent(projectId,"STORYBOARD","Create an editing plan as {shots:[{purpose,narrationPassage,visualDescription,environment,cameraAngle,cameraMovement,lighting,spec,seconds,characterRequirements,animationActions,captionSuggestions,soundEffectSuggestions}]; the four suggestion/requirement/action fields are arrays of strings}. Use 2-12 shots in narration order. spec is an empty object ({}). Divide the concept duration among shots; seconds positive. visualDescription, environment, cameraAngle, cameraMovement and lighting should describe a short procedural-animation beat (shapes, composition, camera move, mood) a visual artist could draw by hand — a later step turns this into code."+kit,{narration:narration,concept:concept},z.object({shots:z.array(animateShot).min(2).max(12)}));
  return agent(projectId,"STORYBOARD","Create an editing plan as {shots:[{purpose,narrationPassage,visualDescription,environment,cameraAngle,cameraMovement,lighting,spec,seconds,characterRequirements,animationActions,captionSuggestions,soundEffectSuggestions}]; the four suggestion/requirement/action fields are arrays of strings}. Use 2-12 shots in narration order. Divide the concept duration among shots; seconds positive. Each shot's spec is ONE of four kinds, chosen by what the shot is actually about: "+
  "(1) {kind:\"abstract\",objects (1-8 of sphere,cube,ring,cone,cylinder,pyramid,diamond),layout (orbit,sequence,layers),movement (orbit,push,pan),material (ceramic,metal,glass),lighting (cool,warm,neutral)} — a stylized geometric diagram whose shape choice, layout and material must visually symbolize THIS shot's specific narrationPassage/visualDescription (e.g. ascending cubes for growth, orbiting rings for cycles, a dominant diamond for value) rather than a generic default; the fallback for anything not covered by (2)/(3)/(4). "+
  "(2) {kind:\"anatomy\",part (human,brain,heart,lungs,liver,kidneys,spine,ribcage,pelvis,digestive-tract,aorta-and-veins),mood (calm,distressed,focused),movement,lighting} — use ONLY when the shot is genuinely about that specific body part or organ system; most parts render from a real CT-scan mesh, so pick the exact organ instead of settling for \"human\". "+
  "(3) {kind:\"molecule\",name (water,methane,carbon-dioxide,benzene),movement,lighting} — use ONLY when the shot is genuinely about one of these exact four molecules; never invent or substitute a different molecule's name, pick \"abstract\" instead if none of the four truly fits. "+
  "(4) {kind:\"object\",item,movement,lighting} — a real, non-branded 3D object, item is EXACTLY one of: computer_desktop_tower_a01,computer_keyboard_a01,computer_monitor_office_a01,phone_reception_b01 (electronics); sofa_soft_b02,furniture_table_coffee_low_a01,kitchenware_bowl_c01,furniture_workbench_modular_a01 (home); vehicle_forklift_blue_a01,handTool_torque_wrench_a01,powerTool_drill_a01 (vehicles/tools); clogs_hospital_a01,ppe_gloves_chemical_a01,ppe_eyeProtection_safetyGlasses_a01,shirt-745d0d18,shoes-8202cb5f,hat-8508094a,beanie-hat-25cb3b05,glasses-d25f2b7d (clothing/wearables); business-female-01,medical-female-01,police-male-01,construction-male-01,pilot-female-01,sports-female-01,fire-female-01 (a specific real rigged human avatar by profession — prefer this over anatomy's generic \"human\" whenever the shot calls for a person in one of these professions). Use ONLY one of these exact item ids, never invent one. "+
  "Prefer (2)/(3)/(4) over (1) whenever they genuinely match the shot's subject — they render far more convincingly — but never force a mismatched fit."+kit,{narration:narration,concept:concept},z.object({shots:z.array(nativeShot).min(2).max(12)}));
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
