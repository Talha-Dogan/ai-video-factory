import {DeleteObjectCommand,GetObjectCommand,PutObjectCommand,S3Client} from "@aws-sdk/client-s3";
import {getSignedUrl} from "@aws-sdk/s3-request-presigner";
import {mkdir,readFile,unlink,writeFile} from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
export const mediaRoot=path.join(process.cwd(),".production-media");
export function mediaPath(file:string){
  if(!/^[a-zA-Z0-9_-]+\.(mp3|mp4)$/.test(file))throw new Error("Geçersiz medya dosyası.");
  return path.join(mediaRoot,file);
}

// .trim(): a GitHub Actions secret saved with a trailing newline (common when set from a file or
// pasted in) otherwise lands in the endpoint hostname and makes `new URL()` throw ERR_INVALID_URL.
const trimmedEnv=(name:string)=>process.env[name]?.trim()||undefined;
const r2AccountId=trimmedEnv("R2_ACCOUNT_ID");
const r2Endpoint=trimmedEnv("R2_ENDPOINT") ?? (r2AccountId?`https://${r2AccountId}.r2.cloudflarestorage.com`:undefined);
const r2Bucket=trimmedEnv("R2_BUCKET");
const r2AccessKeyId=trimmedEnv("R2_ACCESS_KEY_ID");
const r2SecretAccessKey=trimmedEnv("R2_SECRET_ACCESS_KEY");

export const usesObjectStorage=Boolean(r2Endpoint&&r2Bucket&&r2AccessKeyId&&r2SecretAccessKey);
const objectPrefix=(process.env.R2_PREFIX ?? "production-media").replace(/^\/+|\/+$/g,"");
const objectKey=(file:string)=>`${objectPrefix}/${path.basename(mediaPath(file))}`;
let client:S3Client|undefined;
function r2(){
  if(!usesObjectStorage)throw new Error("R2 ortam değişkenleri eksik.");
  return client??=new S3Client({
    region:"auto",endpoint:r2Endpoint,
    credentials:{accessKeyId:r2AccessKeyId!,secretAccessKey:r2SecretAccessKey!},
  });
}

async function storeMedia(file:string,data:Buffer,contentType:string){
  mediaPath(file);
  if(usesObjectStorage){
    await r2().send(new PutObjectCommand({Bucket:r2Bucket!,Key:objectKey(file),Body:data,ContentType:contentType}));
  }else{
    await mkdir(mediaRoot,{recursive:true});
    await writeFile(mediaPath(file),data);
  }
  return file;
}

export async function storeAudio(data:Buffer){
  return storeMedia(randomUUID()+".mp3",data,"audio/mpeg");
}
export async function storeVideo(file:string,data:Buffer){
  return storeMedia(file,data,"video/mp4");
}
export async function readMedia(file:string){
  if(!usesObjectStorage)return readFile(mediaPath(file));
  const result=await r2().send(new GetObjectCommand({Bucket:r2Bucket!,Key:objectKey(file)}));
  if(!result.Body)throw new Error("Medya dosyası bulunamadı.");
  return Buffer.from(await result.Body.transformToByteArray());
}
export async function removeMedia(file:string){
  if(usesObjectStorage){
    await r2().send(new DeleteObjectCommand({Bucket:r2Bucket!,Key:objectKey(file)}));
  }else await unlink(mediaPath(file)).catch(()=>{});
}
export async function signedMediaUrl(file:string,download=false){
  if(!usesObjectStorage)return null;
  const extension=file.endsWith(".mp3")?"mp3":"mp4";
  return getSignedUrl(r2(),new GetObjectCommand({
    Bucket:r2Bucket!,Key:objectKey(file),
    ResponseContentType:extension==="mp3"?"audio/mpeg":"video/mp4",
    ...(download?{ResponseContentDisposition:`attachment; filename="video-factory.${extension}"`}:{}),
  }),{expiresIn:300});
}
