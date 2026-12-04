import assert from "node:assert/strict";
import {test} from "node:test";
import {energyEnvelope, onsetEnvelope, detectBpm, buildBeatGrid, snapToBeat} from "../lib/production/audio-analysis";

test("energy envelope is the RMS of each non-overlapping frame",()=>{
  assert.deepEqual(Array.from(energyEnvelope(new Float32Array(320),160,160)),[0,0]);
  const constant=new Float32Array(320).fill(0.5);
  for(const v of energyEnvelope(constant,160,160))assert.ok(Math.abs(v-0.5)<1e-9);
});

test("onset envelope is the half-wave-rectified first difference",()=>{
  assert.deepEqual(Array.from(onsetEnvelope(Float32Array.from([0,1,1,0,0]))),[0,1,0,0,0]);
});

test("detectBpm recovers tempo and phase from a synthetic click track",()=>{
  // 8000 "samples/sec", 10s, 120 BPM (period 0.5s = 4000 samples), first click at 0.12s (960 samples).
  // frameSize === hopSize (non-overlapping) so each 15-sample click lands cleanly inside one 160-sample
  // frame with silence elsewhere — a clean synthetic case; real audio's broader onset smear is exactly
  // why detectBpm returns an estimate with a confidence score rather than an exact answer.
  const sr=8000,duration=10,period=0.5,offset=0.12;
  const pcm=new Float32Array(sr*duration);
  for(let t=offset;t<duration;t+=period){
    const start=Math.round(t*sr);
    for(let i=0;i<15;i++)pcm[start+i]=1;
  }
  const energy=energyEnvelope(pcm,160,160);
  const onset=onsetEnvelope(energy);
  const fps=sr/160; // 50
  const result=detectBpm(onset,fps);
  assert.ok(Math.abs(result.bpm-120)<0.5,`expected ~120 bpm, got ${result.bpm}`);
  assert.ok(Math.abs(result.offsetSec-0.12)<1e-6,`expected offset 0.12s, got ${result.offsetSec}`);
  assert.ok(result.confidence>0.9,`expected high confidence on a clean click track, got ${result.confidence}`);
});

test("detectBpm rejects a non-positive fps, too-short input, or too-narrow bpm range",()=>{
  const onset=new Float32Array(200);
  assert.throws(()=>detectBpm(onset,0));
  assert.throws(()=>detectBpm(new Float32Array(10),50));
  assert.throws(()=>detectBpm(onset,50,{minBpm:100,maxBpm:100}));
});

test("buildBeatGrid lays out a constant-tempo grid and marks every 4th beat as a downbeat",()=>{
  const grid=buildBeatGrid(120,0.12,4.5);
  assert.equal(grid.beats.length,9);
  assert.deepEqual(grid.beats.map(b=>Math.round(b*1e6)/1e6),[0.12,0.62,1.12,1.62,2.12,2.62,3.12,3.62,4.12]);
  assert.deepEqual(grid.downbeats.map(b=>Math.round(b*1e6)/1e6),[0.12,2.12,4.12]);
  assert.throws(()=>buildBeatGrid(0,0,10));
  assert.throws(()=>buildBeatGrid(NaN,0,10));
});

test("snapToBeat floors to the beat at or before t, and leaves t alone if none qualifies",()=>{
  const beats=[0,0.5,1,1.5];
  assert.equal(snapToBeat(beats,1.3),1);
  assert.equal(snapToBeat(beats,1.5),1.5);
  assert.equal(snapToBeat(beats,10),1.5);
  assert.equal(snapToBeat(beats,-1),-1);
});
