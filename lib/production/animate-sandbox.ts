import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";

export const ANIMATE_SANDBOX_IMAGE="animate-sandbox:7e5eb56";
const TIMEOUT_MS=10*60000;

export interface SandboxResult {ok:boolean; stage:string; textCheck:string|null; ffprobe:unknown; video:string|null; log:string;
  build:{exit:number;out:string}|null; export:{exit:number;out:string}|null; review:{exit:number;out:string}|null;}

// Runs the vendored build->export->review pipeline against hostDir (a piece directory) inside an
// isolated, network-disabled container: no host filesystem or Docker-socket access beyond the one
// bind mount, non-root user, CPU/RAM/process-count limits, hard timeout.
export async function runAnimateSandbox(hostDir:string):Promise<SandboxResult>{
  const name="animate-render-"+randomUUID();
  const args=["run","--rm","--name",name,
    "--network","none","--cpus","4","--memory","3g","--memory-swap","3g","--pids-limit","256",
    "--security-opt","no-new-privileges",
    "--read-only","--tmpfs","/tmp:rw,size=1g,mode=1777","--tmpfs","/home/render:rw,size=512m,uid=10001,gid=10001",
    "-v",hostDir+":/work:rw",
    ANIMATE_SANDBOX_IMAGE];
  let log="";
  const exitCode=await new Promise<number>((resolve)=>{
    const child=spawn("docker",args,{stdio:["ignore","pipe","pipe"]});
    const timeout=setTimeout(()=>{spawn("docker",["kill",name]);},TIMEOUT_MS);
    child.stdout.on("data",d=>{log+=d;});
    child.stderr.on("data",d=>{log+=d;});
    child.on("error",()=>{clearTimeout(timeout);resolve(-1);});
    child.on("exit",code=>{clearTimeout(timeout);resolve(code??-1);});
  });
  const {readFile}=await import("node:fs/promises");
  const path=await import("node:path");
  try{
    const raw=await readFile(path.join(hostDir,"result.json"),"utf8");
    const result=JSON.parse(raw) as Omit<SandboxResult,"log">;
    return {...result,log};
  }catch{
    return {ok:false,stage:"container",textCheck:null,ffprobe:null,video:null,build:null,export:null,review:null,log:log||"container exited "+exitCode+" without writing result.json"};
  }
}
