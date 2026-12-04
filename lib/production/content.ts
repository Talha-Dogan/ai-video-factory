import {z} from "zod";
import {db} from "@/lib/db";
import {planStoryboard,createPlans} from "./storyboard";
import {agent} from "./agent";
import {brave} from "@/lib/trends/brave";
import {decryptSecret} from "@/lib/crypto";
import {academicSources} from "./research";
import {animateEngineOptions} from "./animate-snapshot";
import {categoryBrief} from "./video-categories";
import type {SourceType} from "@/generated/prisma/client";

const text=z.string().trim().min(1).max(4000);
const concept=(duration:30|60)=>z.object({englishTitle:text,openingHook:text,mainAngle:text,audienceInterest:text,approxDurationSec:z.literal(duration),visualApproach:text,finalReveal:text});
const claim=z.object({claim:text,sourceIndex:z.number().int().nonnegative(),confidenceLevel:z.enum(["CONFIRMED","SCIENTIFIC_INTERPRETATION","HISTORICAL_UNCERTAINTY","VISUAL_RECONSTRUCTION"])});
export async function produceContent(projectId:string,duration:30|60){
  const project=await db.project.findUniqueOrThrow({where:{id:projectId},include:{trendCandidate:true}});
  const category=animateEngineOptions.parse(project.engineOptions ?? {}).videoCategory;
  const trend=project.trendCandidate;
  const evidence:{url:string;title:string;summary:string;sourceType:SourceType;publicationDate:Date|null}[]=trend?trend.sourceUrls.map(url=>({url,title:trend.topicName,summary:JSON.stringify(trend.engagementMetrics).slice(0,1600),sourceType:"OTHER",publicationDate:null})):[];
  const search=await agent(projectId,"RESEARCH","Return {query}: a concise English academic search query for the science or history behind this topic. Do not include a viral video title.",project.topic,z.object({query:z.string().min(2).max(160)}));
  try{evidence.push(...await academicSources(search.value.query));}
  catch{await db.activityLog.create({data:{projectId,level:"WARN",message:"Akademik arama kullanılamadı. Erişilebilen kaynaklarla devam edildi."}});}
  const provider=await db.providerConfiguration.findUnique({where:{provider:"WEB_SEARCH"}});
  if(provider?.isActive && provider.encryptedApiKey){
    const others=await brave(decryptSecret(provider.encryptedApiKey),project.topic);
    for(const hit of others) if(!evidence.some(s=>s.url===hit.url))evidence.push({url:hit.url,title:hit.title,summary:hit.description,sourceType:"OTHER",publicationDate:null});
  }
  const research=await agent(projectId,"RESEARCH","Review supplied evidence. Return {claims:[{claim,sourceIndex,confidenceLevel}]}. Index starts at zero. Levels: CONFIRMED, SCIENTIFIC_INTERPRETATION, HISTORICAL_UNCERTAINTY, VISUAL_RECONSTRUCTION. For unverified video descriptions attribute claims explicitly; do not infer intent. Omit unsupported claims.",evidence,z.object({claims:z.array(claim).max(24)}));
  const claims=research.value.claims.filter(c=>evidence[c.sourceIndex]);
  const editorial=await agent(projectId,"EDITORIAL","Propose one short video concept. Return englishTitle,openingHook,mainAngle,audienceInterest,approxDurationSec (use supplied duration in seconds),visualApproach,finalReveal. Video category: "+category+" — "+categoryBrief(category),{duration,topic:project.topic,evidence,claims},concept(duration));
  const script=await agent(projectId,"SCRIPT","Return {narrationText}. Write a complete, speakable English narration for a general American English voice, with a strong hook, cause-and-effect structure and a meaningful reveal. Target 65-75 words for 30 seconds or 130-150 words for 60 seconds according to approxDurationSec. Respect target duration and evidence limits.",{concept:editorial.value,claims,evidence},z.object({narrationText:text}));
  const board=await planStoryboard(projectId,script.value.narrationText,editorial.value,category);
  await db.$transaction(async tx=>{
    const sources=await Promise.all(evidence.map(e=>tx.researchSource.create({data:{projectId,...e}})));
    for(const c of claims) await tx.factualClaim.create({data:{projectId,claim:c.claim,confidenceLevel:c.confidenceLevel,researchSourceId:sources[c.sourceIndex].id,sourceUrl:sources[c.sourceIndex].url}});
    const idea=await tx.videoConcept.create({data:{projectId,...editorial.value,sourceNotes:evidence.map(s=>s.url).join("\n")}});
    const narrationText=script.value.narrationText;
    await tx.script.create({data:{projectId,videoConceptId:idea.id,status:"PENDING_REVIEW",versions:{create:{versionNumber:1,narrationText,wordCount:narrationText.split(/\s+/).length,modelUsed:script.model}},
      storyboards:{create:{scenePlans:{create:createPlans(board.value.shots,duration)}}}}});
    await tx.project.update({where:{id:projectId},data:{status:"SCRIPT_REVIEW"}});
    await tx.activityLog.create({data:{projectId,message:"İngilizce anlatım ve kurgu planı hazır."}});
  });
}
