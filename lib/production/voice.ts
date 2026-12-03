import {mp3Duration} from "./audio-duration";
import {z} from "zod";
import {readFile} from "node:fs/promises";
import {db} from "@/lib/db";
import {decryptSecret} from "@/lib/crypto";
import {alignment,wordsFromAlignment,alignedSceneBounds,FPS} from "./timing";
import {sceneSpec,defaultDirection,primitives} from "./scene-spec";
import {budgetCheck} from "./agent";
import {mediaPath,removeMedia,storeAudio} from "./storage";
export async function produceVoice(projectId:string,recording=false){
  const project=await db.project.findUniqueOrThrow({where:{id:projectId},select:{engine:true}});
  const script=await db.script.findFirstOrThrow({where:{projectId,status:"APPROVED"},orderBy:{createdAt:"desc"},include:{versions:{orderBy:{versionNumber:"desc"},take:1},storyboards:{orderBy:{createdAt:"desc"},take:1,include:{scenePlans:{orderBy:{orderIndex:"asc"}}}}}});
  const version=script.versions[0], plans=script.storyboards[0]?.scenePlans;
  if(!version || !plans?.length)throw new Error("Onaylı metin ve kurgu planı gerekli.");
  const {bytes,words,cfg}=recording
    ? {bytes:await readFile(mediaPath("roger-recording.mp3")),words:[],cfg:{voiceId:"Roger"}}
    : await synthesize(version.narrationText);
  const durationSec=mp3Duration(bytes);
  if(words.length && words.at(-1)!.endTimeSec>durationSec+.1)throw new Error("Kelime zamanları ses dosyasının sonunu aşıyor.");
  const bounds=alignedSceneBounds(plans,words,Math.ceil(durationSec*FPS));
  const filePath=await storeAudio(bytes);
  try{await db.$transaction(async tx=>{
    const audio=await tx.audioAsset.create({data:{projectId,scriptId:script.id,scriptVersionId:version.id,voiceId:cfg.voiceId,provider:recording?"IMPORTED":"ELEVENLABS",text:recording?"":version.narrationText,settings:cfg,filePath,durationSec,wordAlignments:{create:words}}});
    // Kinetic captions: 1-2 word punchy chunks (pair up only if short and not sentence-final), not a flat N-word window.
    let groupIndex=0;
    for(let i=0;i<words.length;){
      const w1=words[i],w2=words[i+1];
      const takeTwo=Boolean(w2)&&w1.word.length+w2.word.length<=12&&!/[.!?:]$/.test(w1.word);
      const group=takeTwo?[w1,w2]:[w1];
      const startFrame=Math.floor(group[0].startTimeSec*FPS);
      const next=words[i+group.length];
      const nextStart=next?Math.floor(next.startTimeSec*FPS):Math.ceil(durationSec*FPS);
      const endFrame=Math.min(nextStart,Math.ceil(group.at(-1)!.endTimeSec*FPS));
      if(endFrame<=startFrame)throw new Error("Altyazı görünür bir kareye sığmıyor.");
      await tx.captionSegment.create({data:{projectId,audioAssetId:audio.id,startFrame,endFrame,text:group.map(w=>w.word).join(" "),words:group,style:{},groupIndex:groupIndex++}});
      i+=group.length;
    }
    for(const [i,p] of plans.entries()){
      if(recording){
        const {startFrame,endFrame}=bounds[i];
        await tx.captionSegment.create({data:{projectId,audioAssetId:audio.id,startFrame,endFrame,text:p.purpose,words:[],style:{type:"scene-heading"},groupIndex:i}});
      }
      // Animate engine reads ScenePlan+bounds directly at render time; it has no native Scene-row representation (objects/camera/template are native-only).
      if(project.engine!=="NATIVE")continue;
      const visual = Array.isArray(p.mainObjects) ? {...defaultDirection,objects:primitives.parse(p.mainObjects)} : sceneSpec.parse(p.mainObjects);
      const template=visual.kind==="abstract"?visual.layout:visual.kind, objects=visual.kind==="abstract"?visual.objects:[];
      const spec={scenePlanId:p.id,sceneIndex:i,...bounds[i],template,environment:p.environment,objects,camera:visual,actions:p.animationActions ?? []};
      await tx.scene.upsert({where:{projectId_sceneIndex:{projectId,sceneIndex:i}},create:{projectId,...spec},update:spec});
    }
    if(!recording)await tx.apiUsage.create({data:{projectId,provider:"ELEVENLABS",characters:version.narrationText.length}});
    await tx.project.update({where:{id:projectId},data:{status:"REVIEW_REQUIRED"}});
    await tx.activityLog.create({data:{projectId,message:recording?"Roger kaydı eklendi. Altyazılarda sahne başlıkları gösterilir.":"Ses, kelime zamanlamaları ve sahneler oluşturuldu."}});
  });}catch(error){await removeMedia(filePath).catch(()=>{});throw error;}
}

async function synthesize(narration:string){
  const provider=await db.providerConfiguration.findUnique({where:{provider:"ELEVENLABS"}});
  const settings=z.object({voiceId:z.string().min(1),modelId:z.string().min(1),speed:z.number().optional(),stability:z.number().optional(),similarity:z.number().optional(),style:z.number().optional()}).safeParse(provider?.config);
  if(!provider?.isActive || !provider.encryptedApiKey || !settings.success)throw new Error("API Ayarları’nda ElevenLabs anahtarı, Voice ID ve model gerekli.");
  const cfg=settings.data;
  await budgetCheck();
  const r=await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(cfg.voiceId)+"/with-timestamps?output_format=mp3_44100_128",{method:"POST",headers:{"xi-api-key":decryptSecret(provider.encryptedApiKey),"Content-Type":"application/json"},signal:AbortSignal.timeout(120000),body:JSON.stringify({text:narration,model_id:cfg.modelId,voice_settings:{speed:cfg.speed,stability:cfg.stability,similarity_boost:cfg.similarity,style:cfg.style}})});
  if(!r.ok)throw new Error("ElevenLabs isteği başarısız (HTTP "+r.status+").");
  const data=z.object({audio_base64:z.string().min(16),alignment}).parse(await r.json());
  const bytes=Buffer.from(data.audio_base64,"base64");
  const words=wordsFromAlignment(data.alignment);
  return {bytes,words,cfg};
}
