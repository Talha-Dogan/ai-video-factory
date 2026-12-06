import Link from "next/link";
import type {Metadata} from "next";
import {ArrowRight, ArrowUpRight} from "lucide-react";
import {getCurrentUser} from "@/lib/auth/current-user";
import {film,links,questions,steps} from "@/components/home/content";
import {FilmPlayer,MobileNav,StartPanel} from "@/components/home/controls";
import {Studio} from "@/components/home/studio";
import "./home.css";

const title="AI Video Factory | Fikirden kısa videoya";
const description="Bir video fikri yaz, trend keşfini incele ve kısa bir videonun senaryodan kurguya nasıl şekillendiğini gör.";
export const metadata:Metadata={title,description,openGraph:{title,description,locale:"tr_TR",type:"website"}};

function Brand(){
  return <a className="brand" href="#baslangic" aria-label="AI Video Factory ana sayfa"><svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#422B79"/><path d="M13 11v19l16-9.5z" fill="#EEF2EA"/><path d="m29 3 1.4 4.5L35 9l-4.6 1.4L29 15l-1.5-4.6L23 9l4.5-1.5z" fill="#8DC996"/></svg>AI Video Factory</a>;
}

export default async function Home(){
  const user=await getCurrentUser();
  const href=user?"/dashboard/overview":"/login",label=user?"Panele git":"Giriş yap";
  return <div className="landing" id="baslangic"><a className="skip" href="#icerik">İçeriğe geç</a>
    <header><div className="wrap topbar"><Brand/><nav aria-label="Ana menü">{links.map(([name,to])=><a key={to} href={to}>{name}</a>)}</nav><Link className="login" href={href}>{label}<ArrowUpRight size={16}/></Link><MobileNav href={href} label={label}/></div></header>
    <main className="wrap" id="icerik">
      <section className="hero"><div className="heroCopy"><h1>Bir sonraki videon <em>hangi konuda</em> olsun?</h1><p>Kendi fikrinle başla ya da trendlerden bir konu seç. Bir fikrin nasıl kısa videoya dönüştüğünü izle.</p><StartPanel/></div><FilmPlayer sample={film}/></section>
      <section className="flow" id="akis"><h2>Nasıl çalışır?</h2><p>Bir Sibirya kurdu fikri üzerinden örnek akış.</p><ol>{steps.map(([name,body],i)=><li key={name}><span aria-hidden="true">0{i+1}</span><h3>{name}</h3><p>{body}</p>{i===2&&film.src&&<a href="#ornek">Örneği izle <ArrowUpRight size={16}/></a>}</li>)}</ol></section>
      <Studio/>
      <section id="sorular" className="faq"><h2>Sık sorulanlar</h2><div>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    </main><footer><div className="wrap"><div className="closing"><h2>İlk konunu seç.</h2><a className="action" href="/dashboard/trends">Trendleri keşfet <ArrowRight size={18}/></a></div><div className="foot"><Brand/><p>Kısa video üretim stüdyosu</p><Link href={href}>{label} ↗</Link></div></div></footer>
  </div>;
}
