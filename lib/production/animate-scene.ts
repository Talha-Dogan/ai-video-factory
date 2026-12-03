import {readFileSync} from "node:fs";
import path from "node:path";
import {z} from "zod";
import {agent} from "./agent";
import type {AnimateSnapshot} from "./animate-snapshot";

const VENDOR=path.join(process.cwd(),"vendor","animate");
const read=(...p:string[])=>readFileSync(path.join(VENDOR,...p),"utf8");

const scenesOut=z.object({scenesJs:z.string().min(40).max(24000)});
export async function generateScenesJs(projectId:string,snapshot:AnimateSnapshot,repairNote?:string){
  const shotList=snapshot.shots.map(s=>`- ${s.key} [${s.t0.toFixed(2)}-${s.t1.toFixed(2)}s]: ${s.title}. ${s.visualDescription} Environment: ${s.environment}. Camera: ${s.cameraAngle}, ${s.cameraMovement}. Lighting: ${s.lighting}. Narration: "${s.narrationPassage}"`).join("\n");
  const instruction=`Write the body of src/scenes.js for a short procedural-animation video, using the "${snapshot.style}" style kit and kit/core.js exactly as documented below.
Output JSON {"scenesJs": "..."}: one JavaScript function per shot, named exactly after its "key" below (e.g. function ${snapshot.shots[0].key}(){...}), drawing that shot's scene on a fixed 1080x1920 canvas.
Globals already in scope (from kit/core.js and kit/morph.js — do not redeclare them): W, H, TT (absolute seconds elapsed in the whole piece — NOT reset per shot), E0 (this shot's own start time in seconds; use TT-E0 for shot-local animation time), F (frame number), B (floor(F/2), the 2s boil index), TAU, ctx, PAL, STYLE, and every helper documented below.
Rules: never use LX/LY/UNIT (fractional layout) — this piece is fixed at 1080x1920 absolute pixels, like the example. Never reference TIMELINE.cues (none are defined) — derive all timing from TT, E0 and the shot's own duration. Never fetch a URL, use a data: URI, or reference an external asset. Keep all drawn text inside x 60-940, y 240-1500 (the platform-UI safe area). Do not animate past t1-E0 seconds of a shot. Write on-screen text in the same language as the narration passages.

## kit/core.js (shared helpers, read the real signatures)
\`\`\`js
${read("kit","core.js")}
\`\`\`

## styles/${snapshot.style}/kit.js
\`\`\`js
${read("styles",snapshot.style,"kit.js")}
\`\`\`

## styles/${snapshot.style}/STYLE.md (how to use this style well)
${read("styles",snapshot.style,"STYLE.md")}

## Shots, in order
${shotList}`+(repairNote?`\n\n## Fix this specific problem from the previous attempt\n${repairNote}`:"");
  return agent(projectId,"SCENE_PLANNING",instruction,{topic:snapshot.topic},scenesOut);
}

const scoreOut=z.object({scoreJs:z.string().max(8000)});
export async function generateScoreJs(projectId:string,snapshot:AnimateSnapshot){
  if(!snapshot.music)return {value:{scoreJs:""},model:"n/a (procedural music disabled)"};
  const instruction=`Write the body that runs inside buildScore() (kit/score-head.js), using only the documented synth calls. Output JSON {"scoreJs": "..."}. to = 'm' (music) or 's' (sfx); set it before each call. Keep it short and match the shots' moods and durations below — do not run past the piece's total duration.

## kit/score-head.js / kit/score-tail.js API (read the real signatures and synth names)
\`\`\`js
${read("kit","score-head.js")}
${read("kit","score-tail.js")}
\`\`\`

## Shots (mood + duration, for pacing the score)
${snapshot.shots.map(s=>`- ${s.key} [${s.t0.toFixed(2)}-${s.t1.toFixed(2)}s]: ${s.lighting} mood. ${s.title}`).join("\n")}`;
  return agent(projectId,"AUDIO_PLANNING",instruction,{topic:snapshot.topic},scoreOut);
}
