import assert from "node:assert/strict";
import {test} from "node:test";
import {wordsFromAlignment,sceneBounds,alignedSceneBounds} from "../lib/production/timing";
import {inspectMp4} from "../lib/production/mp4";
import {mp3Duration} from "../lib/production/audio-duration";
import {parseCompletion,parseAgentJson} from "../lib/production/router-response";
import {z} from "zod";
import {animateEngineOptions,animateSnapshot} from "../lib/production/animate-snapshot";
import {pickAutomaticStyle,AVAILABLE_ANIMATE_STYLES,ANIMATE_STYLES} from "../lib/production/animate-styles";
import {VIDEO_CATEGORY_IDS,VIDEO_CATEGORIES,DEFAULT_VIDEO_CATEGORY} from "../lib/production/video-categories";
import {spliceScenesJs,dependentShotKeys,extractFailingShotKeys} from "../lib/production/animate-scene";
import type {AnimateSnapshot} from "../lib/production/animate-snapshot";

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
test("animate engine options default to cut-paper, automatic style, captions on, music off, documentary category",()=>{
  assert.deepEqual(animateEngineOptions.parse({}),{style:"cut-paper",automaticStyle:true,music:false,musicGenre:"cinematic-ambient",captions:true,videoCategory:"documentary"});
  assert.equal(animateEngineOptions.parse({style:"math"}).style,"math");
  assert.equal(animateEngineOptions.safeParse({style:"not-a-style"}).success,false);
  assert.equal(animateEngineOptions.parse({videoCategory:"product-ad"}).videoCategory,"product-ad");
  assert.equal(animateEngineOptions.safeParse({videoCategory:"not-a-category"}).success,false);
  assert.equal(DEFAULT_VIDEO_CATEGORY,"documentary");
  for(const category of VIDEO_CATEGORY_IDS)assert.ok(VIDEO_CATEGORIES.some(c=>c.id===category));
});
test("automatic style picks a kit that matches the topic, falling back to a category default",()=>{
  assert.equal(pickAutomaticStyle("The Pythagorean theorem explained"),"math");
  assert.equal(pickAutomaticStyle("How a rocket engine's turbine works"),"three-d");
  assert.equal(pickAutomaticStyle("Inside a car factory assembly line"),"isometric");
  assert.equal(pickAutomaticStyle("The history of 8-bit video game consoles"),"pixel");
  assert.equal(pickAutomaticStyle("How spiders weave their webs"),"cut-paper");
  assert.equal(pickAutomaticStyle("A new wireless earbud","product-ad"),"three-d");
  assert.equal(pickAutomaticStyle("A new wireless earbud","narrative"),"cut-paper");
  assert.equal(pickAutomaticStyle("The Pythagorean theorem explained","product-ad"),"math");
  for(const style of AVAILABLE_ANIMATE_STYLES)assert.ok(ANIMATE_STYLES.some(s=>s.id===style));
});
test("animate snapshot rejects out-of-order or overlapping shots",()=>{
  const base={engine:"ANIMATE" as const,style:"cut-paper" as const,music:false,musicGenre:"cinematic-ambient" as const,captions:true,videoCategory:"documentary" as const,audioFile:"voice.mp3",durationSec:10,topic:"t",narration:[]};
  const ok={...base,shots:[{key:"shot1",title:"a",narrationPassage:"x",visualDescription:"x",environment:"x",cameraAngle:"x",cameraMovement:"x",lighting:"x",t0:0,t1:5},{key:"shot2",title:"b",narrationPassage:"x",visualDescription:"x",environment:"x",cameraAngle:"x",cameraMovement:"x",lighting:"x",t0:5,t1:10}]};
  assert.ok(animateSnapshot.safeParse(ok).success);
  const bad={...ok,shots:[ok.shots[0],{...ok.shots[1],t0:4}]};
  assert.equal(animateSnapshot.safeParse(bad).success,false);
});
test("spliceScenesJs replaces only the named shot functions and leaves everything else byte-identical",()=>{
  const original=`function shot1() {\n  cut(rect(0,0,W,H,0), PAL.navy, { key: 'a' });\n  if (true) { spark(1,2,3); }\n  cap("a caption with a literal { brace } inside it");\n}\nfunction shot2() {\n  cut(rect(0,0,W,H,0), PAL.mint, {});\n}\n`;
  const spliced=spliceScenesJs(original,{shot2:"function shot2() { cut(rect(0,0,W,H,0), PAL.yellow, {}); }"});
  assert.ok(spliced.includes("PAL.yellow"));
  assert.ok(!spliced.includes("PAL.mint"));
  assert.ok(spliced.includes("key: 'a'"),"shot1 (not targeted) must be untouched");
  assert.ok(spliced.includes("if (true) { spark(1,2,3); }"),"shot1's nested braces must not confuse the splice");
  assert.ok(spliced.includes("a literal { brace } inside it"),"a brace inside a string literal must not confuse the real-AST parse");
  const appended=spliceScenesJs(original,{shot3:"function shot3() { /* new */ }"});
  assert.ok(appended.includes("function shot3"));
  assert.ok(appended.includes("PAL.mint"),"appending a missing key must not disturb existing shots");
});
test("dependentShotKeys pulls in every shot sharing a characterRequirements tag, transitively",()=>{
  const shot=(key:string,tags:string[]):AnimateSnapshot["shots"][number]=>({key,title:"t",narrationPassage:"n",visualDescription:"v",environment:"e",cameraAngle:"c",cameraMovement:"m",lighting:"l",t0:0,t1:1,characterRequirements:tags});
  const shots=[shot("shot1",["Robot"]),shot("shot2",["robot "," Narrator"]),shot("shot3",["Narrator"]),shot("shot4",[])];
  assert.deepEqual(dependentShotKeys(shots,["shot1"]),["shot1","shot2","shot3"],"shot2 bridges robot<->narrator, pulling shot3 in too");
  assert.deepEqual(dependentShotKeys(shots,["shot4"]),["shot4"],"shot4 shares no tag with anything");
  assert.deepEqual(dependentShotKeys(shots,["shot3"]),["shot1","shot2","shot3"],"closure is symmetric: starting from the other end of the same bridge reaches the same component");
});
test("extractFailingShotKeys finds only the real shot keys a failure's own text names",()=>{
  assert.deepEqual(extractFailingShotKeys("TypeError at shot3 (scenes.js:42:10)",["shot1","shot2","shot3"]),["shot3"]);
  assert.deepEqual(extractFailingShotKeys("shot1 and shot2 both threw",["shot1","shot2","shot3"]),["shot1","shot2"]);
  assert.deepEqual(extractFailingShotKeys("a generic build failure, no shot named",["shot1","shot2"]),[]);
  assert.deepEqual(extractFailingShotKeys("shot10 overflowed",["shot1"]),[],"shot1 must not match inside shot10 (word boundary)");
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
