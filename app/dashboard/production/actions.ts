"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {db} from "@/lib/db";
import {requireUser} from "@/lib/auth/current-user";
import {planStoryboard,createPlans} from "@/lib/production/storyboard";
import {produceContent} from "@/lib/production/content";
import {produceVoice} from "@/lib/production/voice";
import {sceneSpec} from "@/lib/production/scene-spec";
import {timeline} from "@/lib/production/timeline";
import {buildAnimateSnapshot,animateEngineOptions} from "@/lib/production/animate-snapshot";
import {agent,budgetCheck} from "@/lib/production/agent";
import {ANIMATE_ENGINE_ENABLED} from "@/lib/feature-flags";
import {z} from "zod";
import type {ProjectStatus,VideoEngine} from "@/generated/prisma/client";

export async function createProjectAction(_previous:string,form:FormData){
  const user=await requireUser();
  const parsed=z.string().trim().min(3).max(200).safeParse(form.get("topic"));
  if(!parsed.success)return "Konuyu en az 3 karakterle yazın.";
  const topic=parsed.data;
  const engine:VideoEngine=ANIMATE_ENGINE_ENABLED && form.get("engine")==="ANIMATE" ? "ANIMATE" : "NATIVE";
  const engineOptions=engine==="ANIMATE"?animateEngineOptions.parse({
    style:form.get("style")||undefined,
    automaticStyle:form.get("automaticStyle")==="true",
    music:form.get("music")==="true",
    captions:form.get("captions")==="true",
  }):undefined;
  let projectId:string|undefined;
  try{
    await budgetCheck();
    const project=await db.project.create({data:{userId:user.id,title:topic,topic,status:"RESEARCHING",engine,engineOptions}});
    projectId=project.id;
    await db.activityLog.create({data:{userId:user.id,projectId,message:"Konu elle girildi: "+topic}});
    await produceContent(projectId,30);
  }catch(error){
    const msg=error instanceof Error?error.message.slice(0,350):"İşlem tamamlanamadı.";
    if(!projectId)return msg;
    await db.project.update({where:{id:projectId},data:{status:"QUEUED"}});
    await db.activityLog.create({data:{projectId,level:"ERROR",message:msg}});
  }
  revalidatePath("/dashboard/production");revalidatePath("/dashboard/overview");
  redirect("/dashboard/production?project="+projectId);
}
export async function productionAction(id:string,_previous:string,form:FormData){
  const user=await requireUser();
  const project=await db.project.findFirstOrThrow({where:{id,userId:user.id}});
  const intent=form.get("intent");
  let claimed:ProjectStatus|undefined;
  async function claim(from:ProjectStatus[],to:ProjectStatus){
    const r=await db.project.updateMany({where:{id,userId:user.id,status:{in:from},updatedAt:project.updatedAt},data:{status:to}});
    if(!r.count)throw new Error("Proje durumu değişti. Sayfayı yenileyin.");
    claimed=to;
  }
  try{
    if(intent==="content" || intent==="rewrite"){
      const duration = z.union([z.literal("30"), z.literal("60")]).parse(form.get("duration") ?? "30");
      await budgetCheck(Number(project.estimatedCost));
      const allowed:ProjectStatus[]=intent==="rewrite"?["SCRIPT_REVIEW","VOICE_GENERATING"]:["QUEUED"];
      if(project.status==="RESEARCHING" && Date.now()-project.updatedAt.getTime()>15*60000)allowed.push("RESEARCHING");
      await claim(allowed,"RESEARCHING");
      await produceContent(id, duration === "60" ? 60 : 30);
    }else if(intent==="approve"){
      const narration=z.string().trim().min(10).max(4000).parse(form.get("narration"));
      if(project.status!=="SCRIPT_REVIEW")throw new Error("Senaryo inceleme aşamasında değil.");
      const baseline=await db.script.findFirstOrThrow({where:{projectId:id},orderBy:{createdAt:"desc"},include:{videoConcept:true,versions:{orderBy:{versionNumber:"desc"},take:1}}});
      const updatedBoard=baseline.versions[0].narrationText===narration?null:await planStoryboard(id,narration,baseline.videoConcept,project.engine);
      await db.$transaction(async tx=>{
        const row=await tx.project.updateMany({where:{id,userId:user.id,status:"SCRIPT_REVIEW"},data:{status:"VOICE_GENERATING"}});
        if(!row.count)throw new Error("Senaryo zaten işlendi.");
        const s=await tx.script.findFirstOrThrow({where:{projectId:id},orderBy:{createdAt:"desc"},include:{versions:{orderBy:{versionNumber:"desc"},take:1}}});
        if(s.versions[0].narrationText!==narration)await tx.scriptVersion.create({data:{scriptId:s.id,versionNumber:s.versions[0].versionNumber+1,narrationText:narration,wordCount:narration.split(/\s+/).length,createdBy:"USER"}});
        if(updatedBoard)await tx.storyboard.create({data:{scriptId:s.id,scenePlans:{create:createPlans(updatedBoard.value.shots,baseline.videoConcept?.approxDurationSec === 60 ? 60 : 30)}}});
        await tx.script.update({where:{id:s.id},data:{status:"APPROVED"}});
        await tx.activityLog.create({data:{projectId:id,userId:user.id,message:"İngilizce senaryo onaylandı."}});
      });
    }else if(intent==="voice" || intent==="recording"){
      const allowed:ProjectStatus[]=["VOICE_GENERATING"];
      if(project.status==="AUDIO_ANALYZING" && Date.now()-project.updatedAt.getTime()>5*60000)allowed.push("AUDIO_ANALYZING");
      await claim(allowed,"AUDIO_ANALYZING");await produceVoice(id,intent==="recording");
    }else if(intent==="render"){
      const input=project.engine==="ANIMATE"?await buildAnimateSnapshot(id):await timeline(id);
      await db.$transaction(async tx=>{
        const changed=await tx.project.updateMany({where:{id,userId:user.id,updatedAt:project.updatedAt,status:{in:["REVIEW_REQUIRED","COMPLETED"]}},data:{status:"RENDERING"}});
        if(!changed.count)throw new Error("Proje değişti. Sayfayı yenileyin.");
        await tx.renderJob.create({data:{projectId:id,engine:project.engine,outputFormat:input}});
        await tx.activityLog.create({data:{projectId:id,message:"MP4 işi render kuyruğuna eklendi."}});
      });
    }else if(intent==="edit" || intent==="regenerate"){
      if(project.engine!=="NATIVE")throw new Error("Sahne düzenleme yalnızca Native Engine projelerinde kullanılabilir.");
      await claim(["REVIEW_REQUIRED","COMPLETED"],"TIMELINE_BUILDING");
      const t=await timeline(id),index=t.scenes.findIndex(s=>s.id===form.get("scene"));
      if(index<0)throw new Error("Sahne bulunamadı.");
      const scene=t.scenes[index],next=t.scenes[index+1];
      if(intent==="regenerate"){
        const output=await agent(id,"SCENE_PLANNING","Return a single JSON SceneSpec matching the shot's purpose/description. spec is ONE of: {kind:\"abstract\",objects (1-8 of sphere,cube,ring,cone),layout (orbit,sequence,layers),movement (orbit,push,pan),material (ceramic,metal,glass),lighting (cool,warm,neutral)}; {kind:\"anatomy\",part (human,brain,heart,lungs,liver,kidneys,spine,ribcage,pelvis,digestive-tract,aorta-and-veins),mood (calm,distressed,focused),movement,lighting} if the shot is genuinely about that body part/organ; {kind:\"molecule\",name (water,methane,carbon-dioxide,benzene),movement,lighting} if the shot is genuinely about exactly one of those four molecules; {kind:\"object\",item,movement,lighting} for a real non-branded object, item EXACTLY one of computer_desktop_tower_a01,computer_keyboard_a01,computer_monitor_office_a01,phone_reception_b01,sofa_soft_b02,furniture_table_coffee_low_a01,kitchenware_bowl_c01,furniture_workbench_modular_a01,vehicle_forklift_blue_a01,handTool_torque_wrench_a01,powerTool_drill_a01,clogs_hospital_a01,ppe_gloves_chemical_a01,ppe_eyeProtection_safetyGlasses_a01,shirt-745d0d18,shoes-8202cb5f,hat-8508094a,beanie-hat-25cb3b05,glasses-d25f2b7d,business-female-01,medical-female-01,police-male-01,construction-male-01,pilot-female-01,sports-female-01,fire-female-01. Prefer anatomy/molecule/object over abstract when they truly match; never invent an item id or a different molecule name.",scene,sceneSpec);
        const value=output.value,template=value.kind==="abstract"?value.layout:value.kind,objects=value.kind==="abstract"?value.objects:[];
        await db.scene.update({where:{id:scene.id},data:{objects,camera:value,template}});
      }else{
        const end=next?z.coerce.number().int().min(scene.start+1).max(next.end-1).parse(form.get("end")):scene.end;
        await db.$transaction(async tx=>{
          await tx.scene.update({where:{id:scene.id},data:{endFrame:end}});
          if(next)await tx.scene.update({where:{id:next.id},data:{startFrame:end}});
          for(const c of t.captions){const raw=form.get("caption-"+c.id);if(raw!==null)await tx.captionSegment.update({where:{id:c.id},data:{text:z.string().trim().min(1).max(500).parse(raw)}});}
        });
      }
      await db.project.update({where:{id},data:{status:"REVIEW_REQUIRED"}});
      await db.activityLog.create({data:{projectId:id,message:"Sahne güncellendi: "+scene.title}});
    }else throw new Error("Geçersiz işlem.");
  }catch(error){
    if(claimed)await db.project.updateMany({where:{id,status:claimed},data:{status:claimed==="RESEARCHING"?(intent==="rewrite"?project.status:"QUEUED"):claimed==="AUDIO_ANALYZING"?"VOICE_GENERATING":project.status}});
    const msg=error instanceof Error && !(error instanceof z.ZodError) && !error.message.includes("prisma")?error.message.slice(0,350):"İşlem tamamlanamadı. Alanları ve bağlantıları kontrol edin.";
    await db.activityLog.create({data:{projectId:id,level:"ERROR",message:msg}});
    return msg;
  }
  for(const path of ["production","overview","library","logs"])revalidatePath("/dashboard/"+path);
  return "Kaydedildi.";
}
