import {getCurrentUser} from "@/lib/auth/current-user";
import {createRequire} from "node:module";
import path from "node:path";
const local=createRequire(path.join(process.cwd(),"package.json"));
let bundle:string|undefined;
export async function GET(){
  if(!await getCurrentUser())return new Response(null,{status:401});
  try{
    if(!bundle){
      const esbuild:typeof import("esbuild")=local("esbuild");
      const result=await esbuild.build({entryPoints:[path.join(process.cwd(),"render/player.jsx")],bundle:true,write:false,minify:true,define:{"process.env.NODE_ENV":'"production"'}});
      bundle=result.outputFiles[0].text;
    }
    return new Response(bundle,{headers:{"Content-Type":"application/javascript"}});
  }catch{return new Response('document.getElementById("player").textContent="Önizleme paketleri eksik. Remotion Player ve Three.js kurulumunu tamamlayın.";',{headers:{"Content-Type":"application/javascript; charset=utf-8"}});}
}
