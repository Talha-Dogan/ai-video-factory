import {z} from "zod";
const completion=z.object({
  model:z.string().optional(),
  usage:z.object({prompt_tokens:z.number().int().nonnegative().optional(),completion_tokens:z.number().int().nonnegative().optional(),cost:z.number().nonnegative().nullish()}).nullish(),
  choices:z.array(z.object({message:z.object({content:z.string().min(1)})})).min(1),
});
export function parseCompletion(value:unknown){
  const checked=completion.safeParse(value);
  if(!checked.success)throw new Error("OpenRouter geçerli bir yanıt döndürmedi.");
  return checked.data;
}
export function parseAgentJson<T>(input:string,schema:z.ZodType<T>):T{
  const body=input.trim().replace(/^`{3}(?:json)?\s*([\s\S]*?)\s*`{3}$/i,"$1");
  return schema.parse(JSON.parse(body));
}
