import {z} from "zod";
import ts from "typescript";
import {agent} from "./agent";
import {skillContext} from "./skills";
import type {AnimateSnapshot} from "./animate-snapshot";

function shotLine(s:AnimateSnapshot["shots"][number],tag?:string){
  return `- ${s.key} [${s.t0.toFixed(2)}-${s.t1.toFixed(2)}s]${tag?" "+tag:""}: ${s.title}. ${s.visualDescription} Environment: ${s.environment}. Camera: ${s.cameraAngle}, ${s.cameraMovement}. Lighting: ${s.lighting}. Narration: "${s.narrationPassage}"`;
}

const scenesOut=z.object({scenesJs:z.string().min(40).max(32000)});
export async function generateScenesJs(projectId:string,snapshot:AnimateSnapshot,repairNote?:string){
  const shotList=snapshot.shots.map(s=>shotLine(s)).join("\n");
  // The style's kit.js/core.js/STYLE.md content comes from the Skill Registry (lib/production/skills.ts),
  // not a raw readFileSync — this is the one SCENE_PLANNING actually has to write real code against, so
  // the full kit docs are genuinely needed (not a budget-trimmable nice-to-have).
  const kit=await skillContext("SCENE_PLANNING",{engine:"ANIMATE",style:snapshot.style});
  const instruction=`Write the body of src/scenes.js for a short procedural-animation video, using the "${snapshot.style}" style kit and kit/core.js exactly as documented below.
Output JSON {"scenesJs": "..."}: one JavaScript function per shot, named exactly after its "key" below (e.g. function ${snapshot.shots[0].key}(){...}), drawing that shot's scene on a fixed 1080x1920 canvas.
Globals already in scope (from kit/core.js and kit/morph.js — do not redeclare them): W, H, TT (absolute seconds elapsed in the whole piece — NOT reset per shot), E0 (this shot's own start time in seconds; use TT-E0 for shot-local animation time), F (frame number), B (floor(F/2), the 2s boil index), TAU, ctx, PAL, STYLE, and every helper documented below.
Rules: never use LX/LY/UNIT (fractional layout) — this piece is fixed at 1080x1920 absolute pixels, like the example. Never reference TIMELINE.cues (none are defined) — derive all timing from TT, E0 and the shot's own duration. Never fetch a URL, use a data: URI, or reference an external asset. Keep all drawn text inside x 60-940, y 240-1500 (the platform-UI safe area). Do not animate past t1-E0 seconds of a shot. Write on-screen text in the same language as the narration passages.
Take the time to plan each shot's full composition before writing its code — don't settle for one bare shape floating in empty space. Use the kit's full capability (compound objects, grounding/shadows, materials, glow, camera motion — whichever this style's kit documents) to make every shot a detailed, polished scene; prioritize visual detail and quality over a quick minimal placeholder.
${kit}

## Shots, in order
${shotList}`+(repairNote?`\n\n## Fix this specific problem from the previous attempt\n${repairNote}`:"");
  return agent(projectId,"SCENE_PLANNING",instruction,{topic:snapshot.topic},scenesOut);
}

// --- Scene Engine: dependency-aware partial regeneration ---------------------------------------
// Lets a retry (or a future "redo this shot" action) rewrite only the shots that actually need it,
// instead of regenerating the whole piece — cheaper, faster, and it can't regress an already-good
// shot. "Dependency" is deliberately the one real signal this schema already carries: shots that
// share a characterRequirements tag (e.g. both need "the robot protagonist") must look consistent,
// so changing one pulls in every other shot that shares a tag with it, transitively.

// Finds each top-level `function <key>(...) {...}` in scenesJs by real AST position (not brace-
// counting — scenesJs is well-formed JS by the time it's rendered, so this is exact even with
// nested braces, strings or comments inside a shot body).
function parseShotFunctions(scenesJs:string):Map<string,{start:number;end:number}>{
  const source=ts.createSourceFile("scenes.js",scenesJs,ts.ScriptTarget.ES2020,true);
  const map=new Map<string,{start:number;end:number}>();
  for(const stmt of source.statements)
    if(ts.isFunctionDeclaration(stmt) && stmt.name)map.set(stmt.name.text,{start:stmt.getStart(source),end:stmt.getEnd()});
  return map;
}

// Replaces each named shot's function body with its new source; a key with no existing function is
// appended. Positions are resolved once against the original text, then applied back-to-front so
// each splice's offsets stay valid regardless of how much earlier/later text grows or shrinks.
export function spliceScenesJs(original:string,replacements:Record<string,string>):string{
  const fns=parseShotFunctions(original);
  const found=Object.entries(replacements).filter(([key])=>fns.has(key)).sort(([a],[b])=>fns.get(b)!.start-fns.get(a)!.start);
  let result=original;
  for(const [key,code] of found){const at=fns.get(key)!;result=result.slice(0,at.start)+code.trim()+result.slice(at.end);}
  const missing=Object.entries(replacements).filter(([key])=>!fns.has(key));
  for(const [,code] of missing)result+="\n"+code.trim()+"\n";
  return result;
}

const norm=(s:string)=>s.trim().toLowerCase();
// Transitive closure over "shares a characterRequirements tag" — if A and B share a tag, and B and
// C share a (possibly different) tag, changing A also pulls in C.
export function dependentShotKeys(shots:AnimateSnapshot["shots"],changedKeys:string[]):string[]{
  const changed=new Set(changedKeys);
  for(let grew=true;grew;){
    grew=false;
    const changedTags=new Set(shots.filter(s=>changed.has(s.key)).flatMap(s=>s.characterRequirements.map(norm)).filter(Boolean));
    for(const s of shots){
      if(changed.has(s.key))continue;
      if(s.characterRequirements.some(r=>changedTags.has(norm(r)))){changed.add(s.key);grew=true;}
    }
  }
  return shots.map(s=>s.key).filter(k=>changed.has(k));
}

// Which of this piece's real shot keys a failure's own text mentions by name (e.g. a JS stack frame
// naming the function that threw, or a review-stage line naming "shot 3") — the retry loop's signal
// for whether this specific failure can be pinned to one shot, vs. needing a full regeneration.
export function extractFailingShotKeys(logText:string,shotKeys:string[]):string[]{
  return shotKeys.filter(key=>new RegExp("\\b"+key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b").test(logText));
}

const regenOut=z.object({scenes:z.record(z.string(),z.string().min(10).max(8000))});
// Rewrites only `changedKeys` plus whatever dependentShotKeys() pulls in with them, using the
// existing shots' own code as continuity reference instead of asking the model to reinvent them.
export async function regenerateScenesJs(projectId:string,snapshot:AnimateSnapshot,existingScenesJs:string,changedKeys:string[],repairNote?:string){
  const affected=dependentShotKeys(snapshot.shots,changedKeys);
  const affectedSet=new Set(affected);
  const fns=parseShotFunctions(existingScenesJs);
  const keptSource=snapshot.shots.filter(s=>!affectedSet.has(s.key) && fns.has(s.key))
    .map(s=>existingScenesJs.slice(fns.get(s.key)!.start,fns.get(s.key)!.end)).join("\n\n");
  const kit=await skillContext("SCENE_PLANNING",{engine:"ANIMATE",style:snapshot.style});
  const shotList=snapshot.shots.map(s=>shotLine(s,affectedSet.has(s.key)?"(REWRITE THIS ONE)":"(keep consistent with this — do not rewrite it)")).join("\n");
  const instruction=`Rewrite only ${affected.length>1?"these shots":"this shot"} of an existing src/scenes.js for a short procedural-animation video, using the "${snapshot.style}" style kit and kit/core.js exactly as documented below. The other shots already exist (shown below, both as a description and as their real existing code) — do not rewrite them, and keep any color, named helper or recurring character you reuse consistent with how they already draw it.
Output JSON {"scenes": {"<shotKey>": "function <shotKey>(){...}", ...}}: exactly one entry per shot being rewritten — ${affected.join(", ")}. Do not include unchanged shots in the output.
Globals already in scope (from kit/core.js and kit/morph.js — do not redeclare them): W, H, TT (absolute seconds elapsed in the whole piece — NOT reset per shot), E0 (this shot's own start time in seconds; use TT-E0 for shot-local animation time), F (frame number), B (floor(F/2), the 2s boil index), TAU, ctx, PAL, STYLE, and every helper documented below.
Rules: never use LX/LY/UNIT (fractional layout) — this piece is fixed at 1080x1920 absolute pixels. Never reference TIMELINE.cues (none are defined) — derive all timing from TT, E0 and the shot's own duration. Never fetch a URL, use a data: URI, or reference an external asset. Keep all drawn text inside x 60-940, y 240-1500 (the platform-UI safe area). Do not animate past t1-E0 seconds of a shot. Write on-screen text in the same language as the narration passages.
${kit}

## All shots, in order (REWRITE marks which ones)
${shotList}

## Existing code for the shots you must stay consistent with (not being rewritten)
${keptSource||"(none yet — every shot is being rewritten)"}`+(repairNote?`\n\n## Fix this specific problem from the previous attempt\n${repairNote}`:"");
  const result=await agent(projectId,"SCENE_PLANNING",instruction,{topic:snapshot.topic},regenOut);
  const missing=affected.filter(k=>!(k in result.value.scenes));
  if(missing.length)throw new Error("Scene regeneration did not return: "+missing.join(", "));
  return {model:result.model,value:{scenesJs:spliceScenesJs(existingScenesJs,result.value.scenes)},regeneratedKeys:Object.keys(result.value.scenes),affectedKeys:affected};
}
