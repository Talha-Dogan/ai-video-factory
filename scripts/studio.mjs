import {spawn} from "node:child_process";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const worker=spawn(process.execPath,[require.resolve("tsx/cli"),"workers/pipeline-worker.ts"],{stdio:"inherit",windowsHide:true});
const server=spawn(process.execPath,[require.resolve("next/dist/bin/next"),"dev","--hostname","127.0.0.1"],{stdio:"inherit",windowsHide:true});
let closing=false;
function stop(code=0){if(closing)return;closing=true;worker.kill();server.kill();process.exitCode=code;}
worker.on("exit",code=>stop(code??1));
server.on("exit",code=>stop(code??0));
process.on("SIGINT",()=>stop());
process.on("SIGTERM",()=>stop());
