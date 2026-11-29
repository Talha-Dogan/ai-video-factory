import {mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
export const mediaRoot=path.join(process.cwd(),".production-media");
export function mediaPath(file:string){
  if(!/^[a-zA-Z0-9_-]+\.(mp3|mp4)$/.test(file))throw new Error("Geçersiz medya dosyası.");
  return path.join(mediaRoot,file);
}
export async function storeAudio(data:Buffer){
  await mkdir(mediaRoot,{recursive:true});
  const name=randomUUID()+".mp3";await writeFile(mediaPath(name),data,{flag:"wx"});return name;
}
