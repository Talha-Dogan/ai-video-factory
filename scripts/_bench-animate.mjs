import {writePiece} from "../lib/production/animate-piece.ts";
import {ANIMATE_SANDBOX_IMAGE} from "../lib/production/animate-sandbox.ts";
import {mkdtemp,mkdir,readFile} from "node:fs/promises";
import {spawn,execFile} from "node:child_process";
import {randomUUID} from "node:crypto";
import path from "node:path";
import os from "node:os";

const dir = await mkdtemp(path.join(os.tmpdir(), "animate-bench-"));
console.log("dir:", dir);
const seconds = 30;
const snapshot = {
  engine: "ANIMATE", style: "cut-paper", music: false, captions: true,
  audioFile: "fixture.mp3", durationSec: seconds, topic: "Benchmark: 30s Shorts render",
  shots: [
    {key:"shot1",title:"a",narrationPassage:"x",visualDescription:"x",environment:"night",cameraAngle:"x",cameraMovement:"x",lighting:"cool",t0:0,t1:10},
    {key:"shot2",title:"b",narrationPassage:"x",visualDescription:"x",environment:"morning",cameraAngle:"x",cameraMovement:"x",lighting:"warm",t0:10,t1:20},
    {key:"shot3",title:"c",narrationPassage:"x",visualDescription:"x",environment:"night",cameraAngle:"x",cameraMovement:"x",lighting:"cool",t0:20,t1:30},
  ],
  narration: [{t0:0,t1:10,text:"Isik cagi basliyor"},{t0:10,t1:20,text:"and the morning grows"},{t0:20,t1:30,text:"the loop closes"}],
};
const scenesJs = `
function shot1() { cut(rect(-30,-30,W+60,H+60,0), PAL.navy, {key:'bg1'}); spark(500,900,100,{rays:7,mood:'focus',key:'hero'}); yearTag('night'); capStrip('bench shot 1'); }
function shot2() { cut(rect(-30,-30,W+60,H+60,0), PAL.mint, {key:'bg2'}); spark(500,900,110,{rays:8,mood:'happy',key:'hero'}); yearTag('morning'); capStrip('bench shot 2'); }
function shot3() { cut(rect(-30,-30,W+60,H+60,0), PAL.navy, {key:'bg3'}); spark(500,900,100,{rays:9,mood:'wow',key:'hero'}); yearTag('night'); capStrip('bench shot 3'); }
`;
await writePiece(dir, snapshot, scenesJs, "");
await mkdir(path.join(dir,"voice"),{recursive:true});
await new Promise((resolve,reject)=>{
  execFile("docker",["run","--rm","--network","none","-v",dir+":/work:rw","--entrypoint","ffmpeg",ANIMATE_SANDBOX_IMAGE,
    "-y","-hide_banner","-loglevel","error","-f","lavfi","-i",`sine=frequency=440:duration=${seconds}`,"-q:a","2","/work/voice/voice.mp3"],
    err=>err?reject(err):resolve());
});
console.log("fixture tone written; starting timed render...");

const name = "animate-bench-" + randomUUID();
const samples = [];
const poll = setInterval(() => {
  execFile("docker", ["stats", name, "--no-stream", "--format", "{{.CPUPerc}} {{.MemUsage}}"], (err, stdout) => {
    if (!err && stdout.trim()) samples.push(stdout.trim());
  });
}, 2000);

const t0 = Date.now();
const exitCode = await new Promise((resolve) => {
  const child = spawn("docker", ["run","--rm","--name",name,
    "--network","none","--cpus","2","--memory","2g","--memory-swap","2g","--pids-limit","256",
    "--security-opt","no-new-privileges","-v",dir+":/work:rw",ANIMATE_SANDBOX_IMAGE], {stdio:["ignore","inherit","inherit"]});
  child.on("exit", (code) => resolve(code));
});
clearInterval(poll);
const elapsed = (Date.now() - t0) / 1000;
console.log(`\n=== BENCH RESULT ===`);
console.log(`exit code: ${exitCode}, wall time: ${elapsed.toFixed(1)}s for a ${seconds}s 1080x1920 video`);
console.log(`docker stats samples (${samples.length}):`);
for (const s of samples) console.log("  " + s);
try {
  const result = JSON.parse(await readFile(path.join(dir, "result.json"), "utf8"));
  console.log("ok:", result.ok, "textCheck:", result.textCheck);
  const fmt = result.ffprobe?.format;
  if (fmt) console.log("output size:", (Number(fmt.size)/1e6).toFixed(2), "MB, duration:", fmt.duration);
} catch (e) { console.log("no result.json:", e.message); }
console.log("piece dir (not auto-deleted for inspection):", dir);
