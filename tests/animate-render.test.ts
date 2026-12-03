// Real, end-to-end Animate Engine render tests — no paid LLM call (fixture scenesJs, hand-written against
// the real cut-paper kit), no ElevenLabs call (a synthesized test tone stands in for narration audio).
// Exercises the actual vendored build -> export -> review pipeline inside the real Docker sandbox and
// verifies the resulting MP4 with ffprobe. Skips (not fails) if Docker or the sandbox image isn't available,
// since this suite is intentionally excluded from the default `npm test` (see package.json "test:animate").
import assert from "node:assert/strict";
import {test} from "node:test";
import {execFile,execFileSync} from "node:child_process";
import {mkdtemp,mkdir,rm} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {writePiece} from "../lib/production/animate-piece";
import {runAnimateSandbox,ANIMATE_SANDBOX_IMAGE} from "../lib/production/animate-sandbox";
import type {AnimateSnapshot} from "../lib/production/animate-snapshot";

function dockerAvailable(){
  try{execFileSync("docker",["image","inspect",ANIMATE_SANDBOX_IMAGE],{stdio:"ignore"});return true;}catch{return false;}
}
const SKIP=!dockerAvailable();

async function fixtureTone(dir:string,seconds:number){
  await mkdir(path.join(dir,"voice"),{recursive:true});
  await new Promise<void>((resolve,reject)=>{
    execFile("docker",["run","--rm","--network","none","-v",dir+":/work:rw","--entrypoint","ffmpeg",ANIMATE_SANDBOX_IMAGE,
      "-y","-hide_banner","-loglevel","error","-f","lavfi","-i",`sine=frequency=440:duration=${seconds}`,"-q:a","2","/work/voice/voice.mp3"],
      err=>err?reject(err):resolve());
  });
}

// cut-paper scenes adapted (absolute 1080x1920 coords) from the real upstream beat-cut demo (templates/beat-cut/src/scenes.js)
const cutPaperScenesJs=`
function shot1() {
  cut(rect(-30, -30, W + 60, H + 60, 0), PAL.navy, { key: 'wallN', shadow: false, tear: 0, shade: false, pat: pat.dots('rgba(255,230,180,0.10)', 4, 70) });
  cut(ellipsePts(780, 420, 40, 40, 0, 30), '#f6ecc8', { key: 'moon' });
  spark(500, 1060, 96, { rays: 7, mood: 'focus', key: 'hero' });
  yearTag('night'); capStrip('a fixture render, not a real story');
}
function shot2() {
  cut(rect(-30, -30, W + 60, H + 60, 0), PAL.mint, { key: 'wallM', shadow: false, tear: 0, shade: false, pat: pat.stripes('rgba(255,255,255,0.18)', 30, 80) });
  cut(ellipsePts(780, 420, 80, 80, 0, 36), PAL.yellow, { key: 'sun', crayon: '#e6b23a' });
  spark(500, 960, 110, { rays: 8, mood: 'happy', key: 'hero' });
  yearTag('morning'); capStrip('build -> export -> review, for real');
}
`;

function fixtureSnapshot(seconds:number,captions:boolean):AnimateSnapshot{
  const half=seconds/2;
  return {
    engine:"ANIMATE",style:"cut-paper",music:false,captions,
    audioFile:"fixture.mp3",durationSec:seconds,topic:"Fixture render test (Türkçe karakter: ışık, çağ)",
    shots:[
      {key:"shot1",title:"Night",narrationPassage:"test",visualDescription:"a navy night wall with a moon",environment:"night",cameraAngle:"wide",cameraMovement:"none",lighting:"cool",t0:0,t1:half},
      {key:"shot2",title:"Morning",narrationPassage:"test",visualDescription:"a mint morning wall with a sun",environment:"morning",cameraAngle:"wide",cameraMovement:"none",lighting:"warm",t0:half,t1:seconds},
    ],
    narration:captions?[{t0:0,t1:half,text:"Işık çağı başlıyor"},{t0:half,t1:seconds,text:"and the morning grows"}]:[],
  };
}

test("cut-paper fixture: 10s vertical render produces a valid, correctly-sized MP4",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(10,true);
    await writePiece(dir,snapshot,cutPaperScenesJs,"");
    await fixtureTone(dir,10);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.ok(result.video);
    const probe=result.ffprobe as {streams:{codec_type:string;width?:number;height?:number;codec_name?:string}[];format:{duration:string}};
    const video=probe.streams.find(s=>s.codec_type==="video")!, audio=probe.streams.find(s=>s.codec_type==="audio");
    assert.equal(video.width,1080); assert.equal(video.height,1920);
    assert.ok(audio,"expected a muxed audio stream (the fixture voice track)");
    assert.ok(Math.abs(Number(probe.format.duration)-10)<1,"duration should be close to the requested 10s");
    assert.equal(result.textCheck,"PASS");
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("cut-paper fixture: 8s render without captions still produces a valid MP4 (no SRT burn)",{skip:SKIP},async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"animate-test-"));
  try{
    const snapshot=fixtureSnapshot(8,false);
    await writePiece(dir,snapshot,cutPaperScenesJs,"");
    await fixtureTone(dir,8);
    const result=await runAnimateSandbox(dir);
    assert.ok(result.ok,"sandbox run should succeed: "+result.log.slice(-2000));
    assert.equal(result.video,"renders/final.mp4","without captions, export should not produce final-captions.mp4");
  }finally{await rm(dir,{recursive:true,force:true});}
});
