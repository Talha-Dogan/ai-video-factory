// Fast, Docker-free checks for the render sandbox's trust-boundary input validation and its critical
// docker-run/Dockerfile hardening flags. Real end-to-end sandbox behavior is covered (when Docker is
// available) by tests/animate-render.test.ts; this file guards the security properties that suite
// can't check when it skips, since it only runs with a live Docker daemon.
import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdtemp,mkdir,writeFile,truncate,rm,readFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {validateVoiceMp3,MAX_VOICE_MP3_BYTES} from "../lib/production/sandbox-limits";

function validMp3Frame(){
  const frame=Buffer.alloc(Math.floor(144000*128/44100));
  frame.set([255,251,144,0]);
  return frame;
}

test("validateVoiceMp3 is a no-op when voice.mp3 is absent",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"sandbox-limits-"));
  try{await validateVoiceMp3(dir);}finally{await rm(dir,{recursive:true,force:true});}
});

test("validateVoiceMp3 accepts a well-formed MP3",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"sandbox-limits-"));
  try{
    await mkdir(path.join(dir,"voice"),{recursive:true});
    await writeFile(path.join(dir,"voice","voice.mp3"),Buffer.concat([validMp3Frame(),validMp3Frame()]));
    await validateVoiceMp3(dir);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("validateVoiceMp3 rejects a file over the size cap",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"sandbox-limits-"));
  try{
    await mkdir(path.join(dir,"voice"),{recursive:true});
    const file=path.join(dir,"voice","voice.mp3");
    await writeFile(file,"");
    await truncate(file,MAX_VOICE_MP3_BYTES+1); // sparse: no need to actually write 30MB
    await assert.rejects(validateVoiceMp3(dir),/çok büyük/);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("validateVoiceMp3 rejects a file that is not a valid MP3 stream",async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),"sandbox-limits-"));
  try{
    await mkdir(path.join(dir,"voice"),{recursive:true});
    await writeFile(path.join(dir,"voice","voice.mp3"),Buffer.from("not an mp3 at all, just bytes"));
    await assert.rejects(validateVoiceMp3(dir));
  }finally{await rm(dir,{recursive:true,force:true});}
});

test("the docker run invocation keeps network/capability/resource isolation flags",async()=>{
  const src=await readFile(path.join(process.cwd(),"lib","production","animate-sandbox.ts"),"utf8");
  for(const flag of ["--network","\"none\"","--read-only","--cap-drop","\"ALL\"","no-new-privileges","--pids-limit","--memory","--cpus"])
    assert.ok(src.includes(flag),`animate-sandbox.ts should still pass ${flag} to docker run`);
});

test("the sandbox image runs non-root with an inner wall-clock timeout independent of the host watchdog",async()=>{
  const dockerfile=await readFile(path.join(process.cwd(),"docker","animate-sandbox","Dockerfile"),"utf8");
  assert.match(dockerfile,/ENTRYPOINT\s*\[\s*"timeout"/,"the container's own PID 1 should enforce a timeout, not only the host-side one");
  assert.match(dockerfile,/USER render/);
});
