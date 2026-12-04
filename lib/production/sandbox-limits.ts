import {readFile,stat} from "node:fs/promises";
import path from "node:path";
import {mp3Duration} from "./audio-duration";

// A short vertical narration track; even 20 minutes of 192kbps MP3 is ~27MB, so this is generous
// headroom while still bounding ffmpeg's conversion time and the sandbox's tmpfs/disk use.
export const MAX_VOICE_MP3_BYTES=30*1024*1024;

// Trust-boundary check, run right before hostDir is bind-mounted into the render container.
// lib/production/voice.ts already validates freshly-synthesized audio with mp3Duration, but by the
// time runAnimateSandbox() is called that file has been through a temp-dir write and (in production)
// an object-storage round trip — re-check size and structure here rather than trust it blindly.
export async function validateVoiceMp3(hostDir:string):Promise<void>{
  const file=path.join(hostDir,"voice","voice.mp3");
  const info=await stat(file).catch(()=>null);
  if(!info)return;
  if(info.size>MAX_VOICE_MP3_BYTES)throw new Error(`voice.mp3 çok büyük (${info.size} bayt, azami ${MAX_VOICE_MP3_BYTES}).`);
  mp3Duration(await readFile(file));
}
