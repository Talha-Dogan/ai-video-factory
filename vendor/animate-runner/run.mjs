#!/usr/bin/env node
// Orchestrates the vendored animate tools (build -> export -> review) against one mounted piece
// directory and writes /work/result.json. Runs fully inside the render sandbox container; never
// throws past its own top level, so the host side always gets a result file to read.
// usage: node run.mjs /work
import {spawnSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const WORK = process.argv[2];
if (!WORK) { console.error("usage: node run.mjs <piece dir>"); process.exit(2); }
const ANIMATE = "/app/animate";
const run = (file, args) => {
  const r = spawnSync("node", [path.join(ANIMATE, file), ...args], {encoding: "utf8", maxBuffer: 1 << 28});
  return {exit: r.status ?? -1, out: (r.stdout ?? "") + (r.stderr ?? "")};
};
const result = {ok: false, stage: "build", build: null, export: null, review: null, ffprobe: null, video: null, textCheck: null};

// the host hands us voice/voice.mp3 (whatever storage backend it came from); convert once, in-container,
// since ffmpeg only exists in here — export.mjs's piece.json "voice" field expects a .wav
const voiceMp3 = path.join(WORK, "voice", "voice.mp3"), voiceWav = path.join(WORK, "voice", "voice.wav");
if (fs.existsSync(voiceMp3) && !fs.existsSync(voiceWav)) {
  const r = spawnSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", voiceMp3, "-ar", "48000", "-ac", "2", voiceWav], {encoding: "utf8"});
  if (r.status !== 0) { result.stage = "voice-convert"; fs.writeFileSync(path.join(WORK, "result.json"), JSON.stringify(result, null, 2)); process.exit(0); }
}

result.build = run("tools/build.mjs", [WORK]);
if (result.build.exit !== 0) { fs.writeFileSync(path.join(WORK, "result.json"), JSON.stringify(result, null, 2)); process.exit(0); }

result.stage = "export";
// --no-captions: kit/core.js now burns kinetic captions into every frame itself (drawCaptions, called
// from kit/morph.js's renderFrame) — export.mjs's own SRT/ffmpeg subtitle-box burn would just double up.
result.export = run("tools/export.mjs", [WORK, "--workers", "4", "--no-captions"]);
const video = path.join(WORK, "renders", "final.mp4");
if (result.export.exit !== 0 || !fs.existsSync(video)) { fs.writeFileSync(path.join(WORK, "result.json"), JSON.stringify(result, null, 2)); process.exit(0); }
result.video = path.relative(WORK, video);

result.stage = "review";
result.review = run("tools/review.mjs", [WORK]);
const textLine = /^text: (PASS|FAIL)/m.exec(result.review.out);
result.textCheck = textLine ? textLine[1] : "UNKNOWN";

result.stage = "ffprobe";
const probe = spawnSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", video], {encoding: "utf8", maxBuffer: 1 << 28});
try { result.ffprobe = JSON.parse(probe.stdout); } catch { result.ffprobe = null; }

result.ok = result.textCheck !== "FAIL" && !!result.ffprobe;
result.stage = "done";
fs.writeFileSync(path.join(WORK, "result.json"), JSON.stringify(result, null, 2));
