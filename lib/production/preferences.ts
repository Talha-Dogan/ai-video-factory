import {db} from "@/lib/db";
import {z} from "zod";
import {styleIds} from "./styles";
import {presets} from "./presets";
export const preference=z.object({kind:z.literal("studio-v1"),template:z.number().int().min(-1).max(presets.length-1),style:z.enum(styleIds),duration:z.union([z.literal(30),z.literal(60)])});
export const preferenceFilter={metadata:{path:["kind"],equals:"studio-v1"}};
export async function preferences(projectId:string){
 const record=await db.activityLog.findFirst({where:{projectId,...preferenceFilter},orderBy:[{createdAt:"desc"},{id:"desc"}],select:{id:true,metadata:true}});
 return {token:record?.id??"",value:preference.safeParse(record?.metadata).data};
}
