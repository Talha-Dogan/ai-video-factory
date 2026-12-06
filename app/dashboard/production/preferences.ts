"use server";
import {requireUser} from "@/lib/auth/current-user";
import {db} from "@/lib/db";
import {preference,preferenceFilter} from "@/lib/production/preferences";
import {revalidatePath} from "next/cache";
export async function saveDesign(id:string,token:string,input:unknown){
 const user=await requireUser(),metadata=preference.parse(input);
 try{
 await db.$transaction(async tx=>{
 await tx.project.findFirstOrThrow({where:{id,userId:user.id},select:{id:true}});
 const prev=await tx.activityLog.findFirst({where:{projectId:id,...preferenceFilter},orderBy:[{createdAt:"desc"},{id:"desc"}],select:{id:true}});
 if((prev?.id??"")!==token)throw Error("stale");
 await tx.activityLog.create({data:{projectId:id,userId:user.id,metadata,message:"Stüdyo tercihleri kaydedildi."}});
 },{isolationLevel:"Serializable"});
 }catch{return "Kaydedilemedi. Taslağın burada duruyor. Projenin başka sekmede değişmediğini kontrol et."}
 revalidatePath("/dashboard/production");return "";
}
