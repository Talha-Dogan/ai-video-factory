import {stat} from "node:fs/promises";
import {createReadStream} from "node:fs";
import {Readable} from "node:stream";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth/current-user";
import {mediaPath,signedMediaUrl} from "@/lib/production/storage";
export async function GET(req:Request,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser();if(!user)return new Response(null,{status:401});
  const {id}=await params,url=new URL(req.url),audio=url.searchParams.get("type")==="audio";
  const where={id,project:{userId:user.id}};
  const asset=audio?await db.audioAsset.findFirst({where}):await db.generatedVideo.findFirst({where});
  if(!asset?.filePath)return new Response(null,{status:404});
  const remote=await signedMediaUrl(asset.filePath,url.searchParams.has("download"));
  if(remote)return Response.redirect(remote,302);
  const file=mediaPath(asset.filePath);
  const info=await stat(file).catch(()=>null);
  if(!info?.isFile() || !info.size)return new Response(null,{status:404});
  const headers=new Headers({"Content-Type":audio?"audio/mpeg":"video/mp4","Accept-Ranges":"bytes","Cache-Control":"private, no-store"});
  if(url.searchParams.has("download"))headers.set("Content-Disposition",'attachment; filename="video-factory.'+(audio?'mp3':'mp4')+'"');
  const range=req.headers.get("range");
  let start=0,end=info.size-1;
  if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    const unsatisfied=()=>new Response(null,{status:416,headers:{"Content-Range":"bytes */"+info.size}});
    if(!match || (!match[1]&&!match[2]))return unsatisfied();
    if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
    else start=Math.max(0,info.size-Number(match[2]));
    if(start>end || !Number.isSafeInteger(start))return unsatisfied();
    headers.set("Content-Range",`bytes ${start}-${end}/${info.size}`);
  }
  headers.set("Content-Length",String(end-start+1));
  const stream=Readable.toWeb(createReadStream(file,{start,end,signal:req.signal})) as ReadableStream<Uint8Array>;
  return new Response(stream,{status:range?206:200,headers});
}
