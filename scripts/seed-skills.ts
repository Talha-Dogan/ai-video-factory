// Idempotent upsert of the production Skill Registry (see prisma/schema.prisma "Skill" model
// and lib/production/skills.ts). Run with: npm run db:seed-skills
// The animate-kit-* rows read vendor/animate at seed time, so re-run this after re-vendoring.
import {existsSync,readFileSync} from "node:fs";
import path from "node:path";
import {db} from "../lib/db";
import {AVAILABLE_ANIMATE_STYLES} from "../lib/production/animate-styles";

const VENDOR=path.join(process.cwd(),"vendor","animate");
const read=(...p:string[])=>readFileSync(path.join(VENDOR,...p),"utf8");
// kit.src.js is the hand-written source behind a generated kit.js (e.g. three-d's kit.js is a bundled
// Three.js build + this wrapper) — feed the LLM the wrapper, not the whole bundled library source.
const readKit=(style:string)=>{
  const src=path.join(VENDOR,"styles",style,"kit.src.js");
  return existsSync(src)?readFileSync(src,"utf8"):read("styles",style,"kit.js");
};

const SHOT_DIRECTOR_FRAGMENT=`## Shot grammar (camera and editing rules)
Distilled for a fixed-camera-path, code-rendered 9:16 video — not a generative-video prompt.

- Every shot answers one purpose: what does the viewer learn or feel here that they didn't
  before? If nothing, the shot should be cut rather than planned.
- One main camera move per shot (two at most, joined by a clear trigger). Every move is sealed:
  it has a start, an end, a speed, and something that stays fixed — a move with no stated end
  just continues until the clip ends, which reads as aimless.
- When the right move is unclear, describe the shot static first. Add one move only if it
  genuinely serves the purpose above; a move that doesn't help is worse than none.
- Frame 0 is the poster frame (thumbnails use it) — compose it on purpose, never on an empty or
  transitional frame.
- In vertical 9:16, tilts, pushes/pulls and depth carry the frame; wide lateral pans and trucks
  read narrow and are rarely worth it. Keep caption-safe space clear (roughly the lower-middle
  third) when describing where action/text should sit.
- Do not confuse look-alike moves: a pan rotates the camera in place, a truck physically moves it
  sideways; a zoom is optical (lens) magnification, a push/dolly is the camera moving toward the
  subject — they look similar but read differently and should not be used interchangeably.
- Establish geography (where things are relative to each other) before showing action in that
  space, and keep a consistent screen direction across a sequence unless the story needs a hard
  break.`;

async function main(){
  await db.skill.upsert({
    where:{skillId:"shot-director"},
    create:{
      skillId:"shot-director",name:"Shot Director — camera grammar",version:"1.0.0",
      upstreamRepository:"https://github.com/AustinZ21/cinematic-skills",
      upstreamCommit:"0e5b3fe575740cd022d9ffdec7b7568684c885a5",license:"MIT",
      requiredCapabilities:["text-generation"],requiredTools:[],
      applicableAgents:["STORYBOARD"],applicableStyles:[],
      promptFragments:[SHOT_DIRECTOR_FRAGMENT],
      outputSchema:{cameraAngle:"string",cameraMovement:"string"},
      runtimeRestrictions:{},
    },
    update:{promptFragments:[SHOT_DIRECTOR_FRAGMENT]},
  });
  console.log("seeded: shot-director");

  for (const style of AVAILABLE_ANIMATE_STYLES) {
    const fragments=[
      "## kit/core.js (shared helpers, read the real signatures)\n```js\n"+read("kit","core.js")+"\n```",
      "## styles/"+style+"/kit.js\n```js\n"+readKit(style)+"\n```",
      "## styles/"+style+"/STYLE.md (how to use this style well)\n"+read("styles",style,"STYLE.md"),
    ];
    await db.skill.upsert({
      where:{skillId:"animate-kit-"+style},
      create:{
        skillId:"animate-kit-"+style,name:"Animate kit — "+style+" style",version:"1.0.0",
        upstreamRepository:"https://github.com/cth9191/animate",
        upstreamCommit:"7e5eb56feb2dd573f890e1b7b34748af43d58263",license:"MIT",
        requiredCapabilities:["code-generation"],requiredTools:["docker"],
        applicableAgents:["SCENE_PLANNING"],applicableStyles:[style],
        promptFragments:fragments,
        runtimeRestrictions:{engine:"ANIMATE"},
      },
      update:{promptFragments:fragments},
    });
    console.log("seeded: animate-kit-"+style);
  }
}
main().then(()=>process.exit(0)).catch(err=>{console.error(err);process.exit(1);});
