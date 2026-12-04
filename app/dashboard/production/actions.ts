"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {db} from "@/lib/db";
import {requireUser} from "@/lib/auth/current-user";
import {planStoryboard,createPlans} from "@/lib/production/storyboard";
import {produceContent} from "@/lib/production/content";
import {produceVoice} from "@/lib/production/voice";
import {buildAnimateSnapshot,animateEngineOptions} from "@/lib/production/animate-snapshot";
import {AVAILABLE_ANIMATE_STYLES} from "@/lib/production/animate-styles";
import {budgetCheck} from "@/lib/production/agent";
import {z} from "zod";
import type {ProjectStatus} from "@/generated/prisma/client";

export async function createProjectAction(_previous:string,form:FormData){
  const user=await requireUser();
  const parsed=z.string().trim().min(3).max(200).safeParse(form.get("topic"));
  if(!parsed.success)return "Konuyu en az 3 karakterle yazın.";
  const topic=parsed.data;
  const engineOptions=animateEngineOptions.parse({
    style:form.get("style")||undefined,
    automaticStyle:form.get("automaticStyle")==="true",
    music:form.get("music")==="true",
    captions:form.get("captions")==="true",
    videoCategory:form.get("videoCategory")||undefined,
  });
  let projectId:string|undefined;
  try{
    await budgetCheck();
    const project=await db.project.create({data:{userId:user.id,title:topic,topic,status:"RESEARCHING",engine:"ANIMATE",engineOptions}});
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
      const category=animateEngineOptions.parse(project.engineOptions ?? {}).videoCategory;
      const updatedBoard=baseline.versions[0].narrationText===narration?null:await planStoryboard(id,narration,baseline.videoConcept,category);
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
      const input=await buildAnimateSnapshot(id);
      await db.$transaction(async tx=>{
        const changed=await tx.project.updateMany({where:{id,userId:user.id,updatedAt:project.updatedAt,status:{in:["REVIEW_REQUIRED","COMPLETED"]}},data:{status:"RENDERING"}});
        if(!changed.count)throw new Error("Proje değişti. Sayfayı yenileyin.");
        await tx.renderJob.create({data:{projectId:id,engine:"ANIMATE",outputFormat:input}});
        await tx.activityLog.create({data:{projectId:id,message:"MP4 işi render kuyruğuna eklendi."}});
      });
    }else if(intent==="restyle"){
      const styleRaw=form.get("style");
      if(typeof styleRaw!=="string" || !AVAILABLE_ANIMATE_STYLES.includes(styleRaw as typeof AVAILABLE_ANIMATE_STYLES[number]))throw new Error("Geçersiz stil.");
      const style=styleRaw as typeof AVAILABLE_ANIMATE_STYLES[number];
      const options=animateEngineOptions.parse({...animateEngineOptions.parse(project.engineOptions ?? {}),automaticStyle:false,style});
      const changed=await db.project.updateMany({where:{id,userId:user.id,updatedAt:project.updatedAt,status:{in:["REVIEW_REQUIRED","COMPLETED"]}},data:{status:"RENDERING",engineOptions:options}});
      if(!changed.count)throw new Error("Proje değişti. Sayfayı yenileyin.");
      claimed="RENDERING";
      const input=await buildAnimateSnapshot(id);
      await db.$transaction([
        db.renderJob.create({data:{projectId:id,engine:"ANIMATE",outputFormat:input}}),
        db.activityLog.create({data:{projectId:id,message:"Stil değiştirildi: "+style+". MP4 işi render kuyruğuna eklendi."}}),
      ]);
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
