import {z} from "zod";
import {agent} from "./agent";
import {skillContext} from "./skills";
import type {AnimateSnapshot} from "./animate-snapshot";

const scoreOut=z.object({scoreJs:z.string().max(8000)});
export async function generateScoreJs(projectId:string,snapshot:AnimateSnapshot){
  if(!snapshot.music)return {value:{scoreJs:""},model:"n/a (procedural music disabled)"};
  // skillContext's "style" filter key is genre here, not the visual style — Skill rows for AUDIO_PLANNING
  // (scripts/seed-skills.ts) key off music genre ids (lib/production/music-genres.ts), scoped by
  // applicableAgents so this never collides with a SCENE_PLANNING row's visual-style meaning of "style".
  const kit=await skillContext("AUDIO_PLANNING",{engine:"ANIMATE",style:snapshot.musicGenre});
  const instruction=`Write the body that runs inside buildScore() (kit/score-head.js), using only the documented synth calls. Output JSON {"scoreJs": "..."}. to = 'm' (music) or 's' (sfx); set it before each call. Keep it short and match the shots' moods and durations below — do not run past the piece's total duration.
${kit}

## Shots (mood + duration, for pacing the score)
${snapshot.shots.map(s=>`- ${s.key} [${s.t0.toFixed(2)}-${s.t1.toFixed(2)}s]: ${s.lighting} mood. ${s.title}`).join("\n")}`;
  return agent(projectId,"AUDIO_PLANNING",instruction,{topic:snapshot.topic},scoreOut);
}
