import {z} from "zod";
const publication=z.object({DOI:z.string().min(3),title:z.array(z.string()),abstract:z.string().optional(),published:z.object({"date-parts":z.array(z.array(z.number()))}).optional()});
export async function academicSources(query:string){
  const url=new URL("https://api.crossref.org/works");
  url.search=new URLSearchParams({"query.bibliographic":query,rows:"3",filter:"type:journal-article",select:"DOI,title,abstract,published"}).toString();
  const r=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error("Akademik arama başarısız.");
  const {message}=z.object({message:z.object({items:z.array(publication)})}).parse(await r.json());
  return message.items.filter(p=>p.title[0]).map(p=>{
    const parts=p.published?.["date-parts"][0];
    return {url:"https://doi.org/"+p.DOI,title:p.title[0],summary:p.abstract?.replace(/<[^>]+>/g," ").slice(0,2400)??"",sourceType:"ACADEMIC" as const,
      publicationDate:parts?.length?new Date(Date.UTC(parts[0],(parts[1]??1)-1,parts[2]??1)):null};
  });
}
