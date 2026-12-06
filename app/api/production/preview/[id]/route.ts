import {videoStyle} from "@/lib/production/styles";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth/current-user";
import {timeline} from "@/lib/production/timeline";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser(),{id}=await params;
  if(!user || !await db.project.findFirst({where:{id,userId:user.id}}))return new Response(null,{status:404});
  const {audioFile:_,...t}=await timeline(id);
  void _;
  const json=JSON.stringify({...t,frame:Number(new URL(_req.url).searchParams.get("frame")),style:videoStyle(new URL(_req.url).searchParams.get("style")),audio:"/api/production/media/"+t.audioId+"?type=audio"}).replace(/</g,"\\u003c");
  return new Response('<!doctype html><html lang="tr"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Video önizleme</title><body style="margin:0;background:#10161a"><div id="player"></div><script id="timeline" type="application/json">'+json+'</script><script src="/api/production/player"></script></body></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
}
