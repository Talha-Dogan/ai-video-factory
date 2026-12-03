import {mkdtemp, readFile, rm, rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fork} from 'node:child_process';
import assert from 'node:assert/strict';
import {inspectMp4} from '../lib/production/mp4.ts';
import {assertRenderOutput} from '../lib/production/render-spec.ts';

// A local encoder test with a known tone. It never creates a production record.
// Covers one scene of each spec kind (abstract/anatomy/molecule) so a model-builder bug that
// throws during render (not just a zod schema bug) is caught here, not in production.
const sampleRate=16000;
const tone=Buffer.alloc(44+2*sampleRate);
tone.write('RIFF');tone.writeUInt32LE(tone.length-8,4);tone.write('WAVEfmt ',8);
tone.writeUInt32LE(16,16);tone.writeUInt16LE(1,20);tone.writeUInt16LE(1,22);
tone.writeUInt32LE(sampleRate,24);tone.writeUInt32LE(sampleRate*2,28);
tone.writeUInt16LE(2,32);tone.writeUInt16LE(16,34);
tone.write('data',36);tone.writeUInt32LE(sampleRate*2,40);
for(let i=0;i<sampleRate;i++)tone.writeInt16LE(Math.round(1500*Math.sin(i*440*2*Math.PI/sampleRate)),44+2*i);
const audio='data:audio/wav;base64,'+tone.toString('base64');

const specs=[
  {kind:'abstract',objects:['sphere','ring'],layout:'layers',movement:'push',material:'ceramic',lighting:'warm'},
  {kind:'anatomy',part:'lungs',mood:'calm',movement:'orbit',lighting:'cool'}, // no procedural fallback exists for lungs: proves the real GLTF asset path, not a silent fallback
  {kind:'molecule',name:'benzene',movement:'pan',lighting:'neutral'},
  {kind:'object',item:'medical-female-01',movement:'orbit',lighting:'warm'}, // library asset (public/library/), proves buildObject's GLTF path
  {kind:'object',item:'shoes-8202cb5f',movement:'pan',lighting:'neutral'}, // objaverse-clean-glb source (distinct from simready/rocketbox above)
];

for (const spec of specs) {
  const dir=await mkdtemp(path.join(tmpdir(),'video-factory-render-'));
  const file=path.join(dir,'check.mp4');
  try {
    const child=fork(path.resolve('render/export.mjs'),[],{execArgv:[],stdio:['ignore','inherit','inherit','ipc']});
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>child.kill(),300000);
      child.once('error',err=>{clearTimeout(timeout);reject(err)});
      child.once('exit',code=>{clearTimeout(timeout);if(code===0)resolve();else reject(new Error('Render failed ('+spec.kind+'): '+code))});
      child.send({file,props:{frames:30,audio,
        captions:[{start:0,end:30,text:'Encoder check: '+spec.kind}],scenes:[{start:0,end:30,title:'Preview',spec}]}});
    });
    const meta=inspectMp4(await readFile(file));
    assert.equal(meta.width,1080);assert.equal(meta.height,1920);assert.ok(Math.abs(meta.duration-30)<.12);
    assertRenderOutput(meta, 30);
    console.log('Verified MP4 ('+spec.kind+') with video and audio tracks:',meta);
  } finally {
    await rm(file,{force:true});
    await rmdir(dir);
  }
}
