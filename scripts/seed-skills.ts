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

// AUDIO_PLANNING was wired up (lib/production/animate-score.ts) but had zero seeded Skill rows, so
// skillContext("AUDIO_PLANNING",...) always returned "" and generateScoreJs gave the model no
// documentation of the score-head.js/score-tail.js synth API it's supposed to call. This baseline
// row fixes that for every genre; the genre-specific rows below add on top of it (applicableStyles
// is this role's genre filter — see animate-score.ts's comment on why "style" means genre here).
const ANIMATE_SCORE_KIT_FRAGMENT=`## kit/score-head.js + kit/score-tail.js (the synth your scoreJs body runs inside)
Your output is the body of an \`async function buildScore(...)\` — kit/score-head.js opens it (synth
already set up), kit/score-tail.js closes it (render + loudness). Call the instruments below; you
never touch OfflineAudioContext, gain nodes or filters directly.

Pick a bus before each call: \`to = 'm';\` for music, \`to = 's';\` for sound effects. Reverb send
amount (where a \`send\` param exists) is 0 (dry) to about 0.6 (wash). Note names for any \`f\`/\`notes\`
arg that isn't a raw Hz number go through \`nz('D4')\` — octave number, 's' or '#' for sharp, 'b' for
flat (e.g. 'Fs4' or 'F#4', 'Bb3').

Instruments (built on noise buffers, oscillators and biquad filters already wired to the reverb
sends and the narration-ducked music bus — you don't manage any of that):
- \`pluck(t, f, vel, pan=0, dur=0.32, bright=3200, send=0.25)\` — plucked-string tone (triangle + a
  faint octave-up sine through a closing lowpass).
- \`noiseHit(t, dur, type, freq, q, vel, pan=0, send=0, sweepTo=0)\` — filtered noise transient;
  \`type\` is a BiquadFilterType ('lowpass'/'highpass'/'bandpass'/...). Optional \`sweepTo\` sweeps the
  filter frequency across the hit.
- \`sub(t, vel)\` — centered sine sub-bass drop (120Hz -> 36Hz) plus a touch of low noise thump.
- \`sweep(t0, t1, vel, f0, f1, pan=0)\` — a looping band-passed noise sweep between two frequencies.
- \`riser(t0, t1, vel)\` — rising sawtooth + opening lowpass + a built-in sweep: a tension riser.
- \`chime(t, freqs, vel, pan=0)\` — a tiny cascade of sine bells, one per Hz in \`freqs\`.
- \`bass(t, f, vel)\` — a short low triangle note through a lowpass.
- \`blip(t, f0, f1, dur, vel, pan=0)\` — a quick sine portamento blip.
- \`pad(t0, t1, notes, peak, opts={})\` — a held, detuned-sawtooth chord pad across [t0,t1] over an
  array of note names. opts: \`att\`/\`rel\` (seconds, default ~0.4/0.3), \`cut\` (lowpass Hz, default
  1200), \`type\` (oscillator type, default 'sawtooth'), \`pan\`, \`send\`, \`swellTo\`/\`swellAt\` (ramp to a
  second gain level partway through, for a dynamic swell).
- \`drone(t0, t1, f, peak, opts={})\` — a sustained sine drone at a raw Hz value. opts: \`att\`/\`rel\`.
- \`whoosh(t0, t1, vel, pan=0, dir=1)\` — band-sweep transition cue (dir=1 rises low->high, dir=-1
  falls high->low); good for a hard shot cut.
- \`impact(t, vel, pan=0)\` — sub hit + filtered noise thump, for a landing/hard-cut stinger.
- \`click(t, vel, pan=0)\` — a very short high-passed tick (UI click/tick sound).
- \`setMixProfile(name)\` — call once near the top of your score if the default loudness target isn't
  right for this piece: \`'default'\` (-17 dBFS, the normal choice), \`'talking-head'\` (-19 dBFS +
  gentler limiter — extra headroom under dialog-heavy narration beyond the automatic ducking below),
  \`'music-forward'\` (-14 dBFS, louder — for a piece where the music carries more of the mood).

Already handled for you — do not reimplement:
- Music under narration is auto-ducked (gain dip + a presence EQ dip) at every narration line's
  start/end; never write your own ducking logic.
- \`LOOP_T\` is the whole piece's duration in seconds (not a short musical loop) — your body must not
  schedule events past it. The renderer gives a few extra seconds past \`LOOP_T\` for note tails to
  decay, but anything still sounding at \`LOOP_T\` gets folded back onto the start of the render, which
  will click/overlap the piece's opening — let notes released near the end finish (short \`rel\`/\`dur\`)
  rather than ringing past \`LOOP_T\`.
- The piece's shots (with their mood/duration) are given below each time — pace instrument calls to
  those boundaries rather than inventing your own unrelated structure.

You don't call \`renderAudioWav()\`/\`renderAudioStems()\` yourself — those run after your script, to
actually render what you wrote (including once more per stem if the piece requests separate
music/sfx audio).`;

const MUSIC_GENRE_FRAGMENTS:Record<string,string>={
  "cinematic-ambient":`## Genre guidance: Cinematic Ambient
No strict pulse — think in swell durations, not a beat grid.
- Core: one \`drone(t0, t1, f, peak, {att:2, rel:2})\` on a low root (nz('D2') or nz('A2')) sustained
  under most/all of the piece; layer a \`pad(t0, t1, ['D3','F4','A4'], peak, {att:1.5, rel:1.5,
  cut:900, send:0.5})\` that swells in under the emotionally heaviest shot. D3/F4/A4 (a minor third +
  fifth) reads as gravitas; swap in a major third (e.g. 'Fs4') only for a topic that should feel
  genuinely uplifting rather than awed.
- Accents: sparse \`chime\`/\`pluck\` only at shot transitions, mixed quiet (vel 0.15-0.25) — they
  support, they never compete with narration.
- Skip entirely: \`sub\`, \`bass\`, fast \`blip\` runs — too rhythmic/percussive for this mood.
- Reverb: push sends high (0.4-0.6) on everything for spaciousness.
- Arc: near-silent open (first pad/drone attack ~2s), one gentle swell at the emotional peak shot,
  taper in the piece's last ~10% rather than a hard stop.`,
  "corporate":`## Genre guidance: Corporate / Upbeat
Brisk and confident — space rhythmic calls roughly like a 110-128 bpm pulse (quarter notes every
~0.47-0.55s, or eighths at ~0.24-0.27s for extra drive).
- Core: steady \`bass(t, f, vel)\` on the pulse using root notes (nz('D3')/nz('A3')); \`pluck\`/\`blip\`
  call-and-response on a major-leaning triad (e.g. D4/Fs4/A4 — the major third is what separates this
  from cinematic-ambient's minor color) for a bright, confident top line.
- Backing: a thin \`pad\` wash only (low peak ~0.15, short send ~0.2) so it never crowds the pulse;
  occasional \`chime\` on an upbeat to mark a scene change.
- Skip entirely: \`drone\`, long \`sweep\` — too ambient/ominous for this genre.
- Arc: come in within the first 1-2s (no slow fade-in), stay energetically consistent, a brief
  \`riser\` into any shot transition that needs a lift, end on a clean short \`pluck\` tag rather than a
  long tail.`,
  "synthwave":`## Genre guidance: Synthwave
Driving eighth-note pulse, roughly a 95-115 bpm feel.
- Core: \`sub\`/\`bass\` on a repeating eighth- or quarter-note root pulse for the driving low end;
  \`pad(t0, t1, notes, peak, {type:'sawtooth', cut:1800, send:0.3})\` for the wide chord wash — a minor
  triad with an occasional raised-6th passing tone (e.g. A3/C4/E4, passing through 'Fs4') is the
  genre's signature color.
- Top line: \`blip\`/\`pluck\` with \`bright\` pushed to 4000-6000 for a bright arpeggio-like accent.
- Transitions: \`riser\`, \`sweep\`, or the \`whoosh\` cue between shots — this genre leans into retro
  swoosh stingers; pair a \`riser\`+\`impact\` (or \`whoosh\`) at the single biggest transition as the
  one dynamic lift, then settle back to the steady pulse.
- Reverb: moderate sends only (0.25-0.4) — too much washes out the drive.
- Arc: punch in right on the first bass pulse (no fade-in), keep the pulse constant, let it stop
  cleanly at/just before \`LOOP_T\` (short release) rather than a long drone tail.`,
};
// 3 of the 6 declared genres (lib/production/music-genres.ts), done well, rather than 6 done
// thinly — see MUSIC_AGENT_REPORT.md for why lofi/minimal-piano/suspense were left for a follow-up
// pass (same recipe, just not written this round).
const SEEDED_MUSIC_GENRES=["cinematic-ambient","corporate","synthwave"] as const;

const CATEGORY_FRAGMENTS:Record<string,string>={
  "product-ad":`## Category guidance: Product Ad
The product is the only character — no narrator avatar, no unrelated cast.
- Shot 1 establishes the product alone in a clean, premium composition (generous negative space,
  centered or rule-of-thirds hero placement) before anything else happens.
- Each middle shot isolates exactly one feature or benefit; cut away before the eye has to search
  the frame for what matters.
- Favor slow, deliberate camera moves (push, slow orbit, gentle tilt) over fast or busy ones — a
  premium product ad reads as calm and confident, not energetic.
- Lighting/mood language should imply a single dominant light direction and a restrained, repeated
  palette across shots — a different palette or hero color per shot reads as off-brand.
- Final shot is a clean hold: product (or its silhouette/logo) centered, uncluttered, long enough
  to register as the end card — not a fade into unrelated content.`,
  "music-visual":`## Category guidance: Music Visual / Lyric Video
narrationPassage here is a lyric line or beat-aligned phrase, not spoken narration — shots follow
the song's structure, not a cause-and-effect argument.
- Cut on structural boundaries (verse/chorus/drop), not on narrationPassage sentence boundaries —
  a single sustained visual can span several short lyric lines if the section hasn't changed.
- The chorus/hook shot(s) should be the most visually intense or saturated in the piece — every
  other section reads calmer by comparison so the hook actually lands.
- cameraMovement should describe a repeatable motion loop (a bob, a pulse, a steady drift) rather
  than a one-off cinematic move — a lyric video's camera language is rhythmic, not narrative.
- captionSuggestions carry the lyric text itself (kinetic typography is expected to be a primary
  visual element, not just a caption) — treat type as a performer, not a subtitle.
- Do not invent a plot or characters beyond what the lyric states; the visual mood tracks the
  song's energy, not an external story.`,
};
// 2 of the 9 declared categories (lib/production/video-categories.ts) with dedicated guidance —
// the two whose shot grammar differs most from the documentary default, to prove the category
// system genuinely changes output. The rest still work via animate-styles.ts's category-aware
// pickAutomaticStyle fallback and the categoryBrief() text injected directly into the
// EDITORIAL/STORYBOARD prompts (content.ts, storyboard.ts) even without a seeded row — same
// "always works, just less specific" principle as an un-seeded music genre.
const SEEDED_VIDEO_CATEGORIES=["product-ad","music-visual"] as const;

async function main(){
  await db.skill.upsert({
    where:{skillId:"animate-score-kit"},
    create:{
      skillId:"animate-score-kit",name:"Animate score kit — score-head/score-tail API",version:"1.0.0",
      upstreamRepository:"https://github.com/cth9191/animate",
      upstreamCommit:"7e5eb56feb2dd573f890e1b7b34748af43d58263",license:"MIT",
      requiredCapabilities:["code-generation"],requiredTools:[],
      applicableAgents:["AUDIO_PLANNING"],applicableStyles:[],
      promptFragments:[ANIMATE_SCORE_KIT_FRAGMENT],
      runtimeRestrictions:{engine:"ANIMATE"},
    },
    update:{promptFragments:[ANIMATE_SCORE_KIT_FRAGMENT]},
  });
  console.log("seeded: animate-score-kit");

  for (const genre of SEEDED_MUSIC_GENRES) {
    const fragment=MUSIC_GENRE_FRAGMENTS[genre]!;
    await db.skill.upsert({
      where:{skillId:"animate-score-genre-"+genre},
      create:{
        skillId:"animate-score-genre-"+genre,name:"Animate score genre — "+genre,version:"1.0.0",
        license:"N/A (original guidance, not derived from a third-party source)",
        requiredCapabilities:["text-generation"],requiredTools:[],
        applicableAgents:["AUDIO_PLANNING"],applicableStyles:[genre],
        promptFragments:[fragment],
        runtimeRestrictions:{engine:"ANIMATE"},
      },
      update:{promptFragments:[fragment]},
    });
    console.log("seeded: animate-score-genre-"+genre);
  }

  for (const category of SEEDED_VIDEO_CATEGORIES) {
    const fragment=CATEGORY_FRAGMENTS[category]!;
    await db.skill.upsert({
      where:{skillId:"animate-category-"+category},
      create:{
        skillId:"animate-category-"+category,name:"Animate category — "+category,version:"1.0.0",
        license:"N/A (original guidance, not derived from a third-party source)",
        requiredCapabilities:["text-generation"],requiredTools:[],
        applicableAgents:["STORYBOARD"],applicableStyles:[],
        promptFragments:[fragment],
        runtimeRestrictions:{engine:"ANIMATE",category},
      },
      update:{promptFragments:[fragment]},
    });
    console.log("seeded: animate-category-"+category);
  }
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
