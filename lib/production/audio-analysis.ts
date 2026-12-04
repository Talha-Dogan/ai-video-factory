// Lightweight, dependency-free audio analysis for user-uploadable background music: decode with the
// ffmpeg binary (same spawn-a-CLI pattern vendor/animate/tools/review.mjs already uses elsewhere in
// this project's render pipeline), then pure-TS energy/onset envelopes and a constant-tempo beat grid.
//
// Technique mined from mexicat/pdoom-video (MIT license; see MUSIC_AGENT_REPORT.md for the exact
// files read and what was and wasn't ported): analysis/analyze.py's fit_grid() does a coarse-to-fine
// tempo+phase grid search scored against an onset-strength envelope, and app/src/engine/audio.ts
// consumes the result as beats[]/downbeats[] arrays with binary-searchable beatAt()/timeOfBeat()
// helpers. This file reimplements that *idea* from scratch, much simplified: one full-band
// energy-flux envelope (not librosa's mel-spectrogram onset strength or per-band kick/snare/hat
// detectors), autocorrelation for the tempo instead of a brute-force bpm sweep, and a single
// grid-phase search. No code was copied from pdoom-video.

import {spawn} from "node:child_process";

export interface BeatGrid {
  bpm: number;
  offsetSec: number;
  beats: number[];
  downbeats: number[];
}

// --- ffmpeg decode (I/O) -----------------------------------------------------------------------
// Untested in this session: there is no ffmpeg binary on this dev machine, and starting the render
// sandbox/Docker was out of scope (see MUSIC_AGENT_REPORT.md). Written against the same ffmpeg CLI
// shape vendor/animate/tools/review.mjs already relies on (`-ac 1 -ar <sr> -f <pcm> -` to stdout).
// The pure functions below don't depend on this — they take a decoded Float32Array directly and are
// unit-tested against synthetic PCM fixtures.
export function decodeMono(filePath: string, sampleRate = 22050): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", ["-v", "error", "-i", filePath, "-ac", "1", "-ar", String(sampleRate), "-f", "f32le", "-"]);
    const chunks: Buffer[] = [];
    let stderr = "";
    ff.stdout.on("data", (c: Buffer) => chunks.push(c));
    ff.stderr.on("data", (c: Buffer) => { stderr += c.toString(); });
    ff.on("error", reject);
    ff.on("close", (code) => {
      if (code !== 0) { reject(new Error("ffmpeg decode failed (exit " + code + "): " + stderr.slice(-500))); return; }
      const buf = Buffer.concat(chunks);
      const floatLen = Math.floor(buf.length / 4);
      // copy out of the Buffer's pool-backed ArrayBuffer so the Float32Array isn't tied to Node's shared pool
      resolve(new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + floatLen * 4)));
    });
  });
}

// --- pure DSP (no I/O, fully unit-tested) ------------------------------------------------------

/** Short-time RMS energy, one value every `hopSize` samples over a `frameSize`-sample window. */
export function energyEnvelope(pcm: Float32Array, frameSize: number, hopSize: number): Float32Array {
  const n = Math.max(0, Math.floor((pcm.length - frameSize) / hopSize) + 1);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const start = i * hopSize;
    let sum = 0;
    for (let j = 0; j < frameSize; j++) { const s = pcm[start + j]; sum += s * s; }
    out[i] = Math.sqrt(sum / frameSize);
  }
  return out;
}

/** Half-wave-rectified first difference of the energy envelope: a simple full-band onset-strength
 * curve. The lightweight substitute for librosa's mel-spectrogram spectral flux — cheaper and less
 * selective, but enough to find a tempo grid on music with a clear beat. */
export function onsetEnvelope(energy: Float32Array): Float32Array {
  const out = new Float32Array(energy.length);
  for (let i = 1; i < energy.length; i++) out[i] = Math.max(0, energy[i] - energy[i - 1]);
  return out;
}

/** Autocorrelation tempo estimate from an onset envelope sampled at `fps` frames/sec, then a phase
 * search over one beat period for the offset whose predicted beat times land on the most onset
 * energy. `fps` must match how the envelope was built (sampleRate / hopSize). */
export function detectBpm(onset: Float32Array, fps: number, opts: {minBpm?: number; maxBpm?: number} = {}): {bpm: number; offsetSec: number; confidence: number} {
  const minBpm = opts.minBpm ?? 60, maxBpm = opts.maxBpm ?? 180;
  if (!(fps > 0)) throw new Error("fps must be positive");
  if (onset.length < fps) throw new Error("audio too short to estimate tempo");
  const minLag = Math.max(1, Math.round(fps * 60 / maxBpm)), maxLag = Math.min(onset.length - 1, Math.round(fps * 60 / minBpm));
  if (minLag >= maxLag) throw new Error("bpm range too narrow for this envelope's length");
  let bestLag = minLag, bestScore = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = lag; i < onset.length; i++) sum += onset[i] * onset[i - lag];
    if (sum > bestScore) { bestScore = sum; bestLag = lag; }
  }
  const periodFrames = bestLag;
  let bestOffset = 0, bestOffsetScore = -Infinity;
  for (let off = 0; off < periodFrames; off++) {
    let sum = 0, count = 0;
    for (let i = off; i < onset.length; i += periodFrames) { sum += onset[i]; count++; }
    const score = count ? sum / count : 0;
    if (score > bestOffsetScore) { bestOffsetScore = score; bestOffset = off; }
  }
  const mean = onset.reduce((a, b) => a + b, 0) / (onset.length || 1) || 1e-9;
  const confidence = Math.max(0, Math.min(1, bestOffsetScore / (mean * 4)));
  return {bpm: 60 / (periodFrames / fps), offsetSec: bestOffset / fps, confidence};
}

/** Constant-tempo beat grid over [0, durationSec) from a detected bpm/offset. Mirrors the
 * beats[]/downbeats[] shape pdoom-video's data/audio.json uses (consumed there via binary search in
 * AudioData.beatAt/timeOfBeat) so the same snap-to-beat technique below can be reused on it, without
 * copying that file's code. */
export function buildBeatGrid(bpm: number, offsetSec: number, durationSec: number, beatsPerBar = 4): BeatGrid {
  if (!(bpm > 0) || !Number.isFinite(bpm)) throw new Error("invalid bpm");
  const period = 60 / bpm;
  const offset = ((offsetSec % period) + period) % period;
  const beats: number[] = [];
  for (let t = offset; t < durationSec; t += period) beats.push(t);
  const downbeats = beats.filter((_, i) => i % beatsPerBar === 0);
  return {bpm, offsetSec: offset, beats, downbeats};
}

/** Snap `t` to the nearest beat at or before it (never forward) — the technique pdoom-video's
 * app/src/timeline.ts uses to cut scenes on the beat without ever lagging past the cue point. If no
 * beat is at/before `t`, returns `t` unchanged. */
export function snapToBeat(beats: number[], t: number): number {
  let snapped = t;
  for (const b of beats) { if (b <= t) snapped = b; else break; }
  return snapped;
}
