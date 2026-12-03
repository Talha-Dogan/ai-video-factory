import assert from "node:assert/strict";
import {test} from "node:test";
import {wordsFromAlignment,sceneBounds,alignedSceneBounds} from "../lib/production/timing";
import {inspectMp4} from "../lib/production/mp4";
import {mp3Duration} from "../lib/production/audio-duration";
import {sceneSpec, readSpec, defaultDirection} from "../lib/production/scene-spec";
import {parseCompletion,parseAgentJson} from "../lib/production/router-response";
import {z} from "zod";
import {assertRenderOutput,renderSnapshot} from "../lib/production/render-spec";
import {animateEngineOptions,animateSnapshot} from "../lib/production/animate-snapshot";
import {pickAutomaticStyle,AVAILABLE_ANIMATE_STYLES} from "../lib/production/animate-styles";

test("render jobs reject gaps, unsafe media paths and out-of-range captions",()=>{
  const job={fps:30,frames:30,audioFile:"voice.mp3",
    captions:[{start:2,end:28,text:"Opening"}],scenes:[{spec:defaultDirection,title:"Opening",start:0,end:30}]};
  assert.ok(renderSnapshot.safeParse(job).success);
  assert.ok(!renderSnapshot.safeParse({...job,frames:31}).success);
  assert.ok(!renderSnapshot.safeParse({...job,audioFile:"../voice.mp3"}).success);
  assert.ok(!renderSnapshot.safeParse({...job,captions:[{start:2,end:31,text:"Opening"}]}).success);
});

test("MP4 quality control accepts the selected cut for shorter and longer narration", () => {
  for (const [duration, frames] of [[undefined, 882], [30, 942], [60, 1740], [60, 1860]] as const) {
    const job = renderSnapshot.parse({
      duration, frames, fps: 30, audioFile: "voice.mp3",
      captions: [{start: 0, end: frames, text: "Opening"}],
      scenes: [{spec: defaultDirection, title: "Opening", start: 0, end: frames}],
    });
    const meta = {width: 1080, height: 1920, duration: duration ?? 30};
    assert.doesNotThrow(() => assertRenderOutput(meta, job.duration));
    assert.throws(() => assertRenderOutput({...meta, duration: frames / job.fps}, job.duration));
  }
});

test("the renderer accepts only registered objects, materials and camera movements",()=>{
  const valid={...defaultDirection,objects:["ring","cube"]};
  assert.deepEqual(sceneSpec.parse(valid),valid);
  for(const invalid of [{objects:[]},{objects:["javascript"]},{layout:"unknown"},{movement:"eval"}])
    assert.equal(sceneSpec.safeParse({...valid,...invalid}).success,false);
  assert.deepEqual(readSpec({movement:"legacy dolly"}),defaultDirection);
});
test("scenes about a body part or a known molecule render as anatomy/molecule, not forced abstract shapes",()=>{
  assert.deepEqual(sceneSpec.parse({kind:"anatomy",part:"brain",movement:"orbit",lighting:"cool"}),{kind:"anatomy",part:"brain",mood:"calm",movement:"orbit",lighting:"cool"});
  assert.deepEqual(sceneSpec.parse({kind:"molecule",name:"benzene",movement:"push",lighting:"neutral"}),{kind:"molecule",name:"benzene",movement:"push",lighting:"neutral"});
  assert.equal(sceneSpec.safeParse({kind:"molecule",name:"caffeine",movement:"push",lighting:"neutral"}).success,false);
  assert.deepEqual(sceneSpec.parse({kind:"anatomy",part:"lungs",movement:"push",lighting:"neutral"}),{kind:"anatomy",part:"lungs",mood:"calm",movement:"push",lighting:"neutral"});
  assert.equal(sceneSpec.safeParse({kind:"anatomy",part:"pancreas",movement:"push",lighting:"neutral"}).success,false);
  // rows/agent output written before "kind" existed still read as abstract scenes
  assert.equal(readSpec({layout:"orbit",movement:"orbit",material:"ceramic",lighting:"cool",objects:["sphere"]}).kind,"abstract");
});
test("a shot about a real library object (electronics/home/vehicle/clothing/human) renders as that object, not a fabricated item id",()=>{
  assert.deepEqual(sceneSpec.parse({kind:"object",item:"medical-female-01",movement:"orbit",lighting:"cool"}),{kind:"object",item:"medical-female-01",movement:"orbit",lighting:"cool"});
  assert.deepEqual(sceneSpec.parse({kind:"object",item:"shoes-8202cb5f",movement:"pan",lighting:"warm"}),{kind:"object",item:"shoes-8202cb5f",movement:"pan",lighting:"warm"});
  assert.equal(sceneSpec.safeParse({kind:"object",item:"a-made-up-item",movement:"orbit",lighting:"cool"}).success,false);
});
test("agent contracts reject missing narration and accept fenced JSON",()=>{
  const script=z.object({narrationText:z.string().min(1)});
  assert.equal(parseAgentJson('```json\n{"narrationText":"Hello."}\n```',script).narrationText,"Hello.");
  assert.throws(()=>parseAgentJson('{"narrationText":""}',script));
  assert.throws(()=>parseCompletion({choices:[]}));
});
test("MP3 duration includes complete frames and rejects truncated speech",()=>{
  const frame=Buffer.alloc(Math.floor(144000*128/44100));
  frame.set([255,251,144,0]);
  assert.equal(mp3Duration(Buffer.concat([frame,frame])),2304/44100);
  assert.throws(()=>mp3Duration(frame.subarray(0,-1)));
});
test("character alignment uses actual start and end times",()=>{
  assert.deepEqual(wordsFromAlignment({characters:["a"," ","b"],character_start_times_seconds:[0,.2,.4],character_end_times_seconds:[.1,.3,.8]}),[{word:"a",startTimeSec:0,endTimeSec:.1},{word:"b",startTimeSec:.4,endTimeSec:.8}]);
  assert.throws(()=>wordsFromAlignment({characters:["a"],character_start_times_seconds:[],character_end_times_seconds:[]}));
});
test("animate engine options default to cut-paper, automatic style, captions on, music off",()=>{
  assert.deepEqual(animateEngineOptions.parse({}),{style:"cut-paper",automaticStyle:true,music:false,captions:true});
  assert.equal(animateEngineOptions.parse({style:"math"}).style,"math");
  assert.equal(animateEngineOptions.safeParse({style:"isometric"}).success,false);
});
test("automatic style picks math for math-flavoured topics and cut-paper otherwise",()=>{
  assert.equal(pickAutomaticStyle("The Pythagorean theorem explained"),"math");
  assert.equal(pickAutomaticStyle("How spiders weave their webs"),"cut-paper");
  for(const style of AVAILABLE_ANIMATE_STYLES)assert.ok(["cut-paper","math"].includes(style));
});
test("animate snapshot rejects out-of-order or overlapping shots",()=>{
  const base={engine:"ANIMATE" as const,style:"cut-paper" as const,music:false,captions:true,audioFile:"voice.mp3",durationSec:10,topic:"t",narration:[]};
  const ok={...base,shots:[{key:"shot1",title:"a",narrationPassage:"x",visualDescription:"x",environment:"x",cameraAngle:"x",cameraMovement:"x",lighting:"x",t0:0,t1:5},{key:"shot2",title:"b",narrationPassage:"x",visualDescription:"x",environment:"x",cameraAngle:"x",cameraMovement:"x",lighting:"x",t0:5,t1:10}]};
  assert.ok(animateSnapshot.safeParse(ok).success);
  const bad={...ok,shots:[ok.shots[0],{...ok.shots[1],t0:4}]};
  assert.equal(animateSnapshot.safeParse(bad).success,false);
});
test("timeline covers all audio frames exactly, even for very short shots",()=>{
  const shots=sceneBounds([.001,5,1],181);assert.equal(shots[0].startFrame,0);assert.equal(shots[2].endFrame,181);
  shots.forEach((shot,i)=>{assert.ok(shot.endFrame>shot.startFrame);if(i)assert.equal(shot.startFrame,shots[i-1].endFrame);});
  assert.throws(()=>sceneBounds([1,1,1],2));
});
test("a matching narration passage starts the shot on the recorded word",()=>{
  const plans=[{approxDurationSec:1,narrationPassage:"First."},{approxDurationSec:1,narrationPassage:"Then look!"}];
  const words=[{word:"First.",startTimeSec:0},{word:"Then",startTimeSec:1.2},{word:"look!",startTimeSec:1.5}];
  assert.deepEqual(alignedSceneBounds(plans,words,60),[{startFrame:0,endFrame:36},{startFrame:36,endFrame:60}]);
});
test("reject empty, truncated or trackless MP4",()=>{
  for(const data of [Buffer.alloc(0),Buffer.from("000000146d646174","hex"),Buffer.from("000000096d64617400","hex")])assert.throws(()=>inspectMp4(data));
});
