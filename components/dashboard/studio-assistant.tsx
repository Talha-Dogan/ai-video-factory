"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Captions, Clapperboard, Coins, Crop, ImagePlus, Scissors, Sparkles } from "lucide-react";
import { sampleCreditBalance, sampleVideoCost, studioHome } from "./studio-data";

const actions = [
  { label: "Son projeme ne oldu?", group: "Hesabın", icon: Clapperboard, detail: "Üretim aşamasını ve son düzenlemeleri projelerinde incele.", href: "/dashboard/production", linkLabel: "Projelerim" },
  { label: "Kaç kredim kaldı?", group: "Üretim ve Harcama", icon: Coins, detail: "Örnek bakiye: " + sampleCreditBalance + " kredi ≈ " + sampleCreditBalance / sampleVideoCost + " video. Bu stüdyoda gerçek kredi bakiyesi bağlı değil." },
  { label: "Fotoğrafı 5 sn’lik videoya çevir", group: "Benim İçin Yap", icon: ImagePlus, detail: "Bir fotoğraf ekle, 5 saniyelik bir hareket tarif et ve planı incele. Görselden video işleme prototip aşamasında.", href: studioHome + "?mode=image#video-prompt", linkLabel: "Taslak planı aç" },
  { label: "Videoya altyazı ekle", group: "Benim İçin Yap", icon: Captions, detail: "Projeni aç ve düzenleyicide mevcut sesle eşleşen altyazıları incele. Önce projeni seç.", href: "/dashboard/editor", linkLabel: "Düzenleyiciyi aç" },
  { label: "Reels / TikTok formatına getir", group: "Benim İçin Yap", icon: Crop, detail: "Yeni bir 9:16 taslak hazırla. Var olan videoyu otomatik kırpma bu prototipte kullanıma açık değil.", href: studioHome + "?mode=reels#video-prompt", linkLabel: "9:16 taslağı aç" },
  { label: "Sessiz yerleri kes", group: "Benim İçin Yap", icon: Scissors, detail: "Ses aralıkları incelenir, önerilen kesimler listelenir ve senin onayınla uygulanır. Sessizlik algılama prototip aşamasında." },
];

const sections = ["Hesabın", "Üretim ve Harcama", "Benim İçin Yap"];

export function StudioAssistant({ onNavigate }: { onNavigate?: () => void }) {
  const [selected, setSelected] = useState<(typeof actions)[number]>();
  const [history, setHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  return (
    <div className="assistant-content">
      <p className="sub">Devam etmeden önce işlem planını ve maliyeti görürsün.</p>
      <button type="button" className="assistant-history" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>
        Bu oturumun geçmişi
      </button>
      {showHistory && <div className="assistant-plan">
        {history.length ? <ul>{history.map((label) => <li key={label}>{label}</li>)}</ul> : <p>Henüz bir plan açılmadı.</p>}
      </div>}

      {selected && <section className="assistant-plan" aria-labelledby="assistant-plan-title" aria-live="polite">
        <h3 id="assistant-plan-title">{selected.label}</h3>
        <p>{selected.detail}</p>
        <p className="sub">Planı inceleme · 0 kredi</p>
        {selected.href && (
          <Link className="btn primary" href={selected.href} onClick={onNavigate}>
            {selected.linkLabel} <ArrowRight />
          </Link>
        )}
        <button type="button" className="assistant-history" onClick={() => setSelected(undefined)}>Planı kapat</button>
      </section>}

      {sections.map((group) => (
        <section className="assistant-group" key={group} aria-label={group}>
          <h3>{group}</h3>
          {actions.filter((action) => action.group === group).map((action) => (
            <button
              key={action.label}
              type="button"
              aria-pressed={selected?.label === action.label}
              onClick={() => {
                setSelected(action);
                setHistory((previous) => [action.label, ...previous.filter((label) => label !== action.label)]);
              }}
            >
              <action.icon aria-hidden="true" /> <span>{action.label}</span>
            </button>
          ))}
        </section>
      ))}
      <p className="assistant-note"><Sparkles aria-hidden="true" /> Öneriler bir plan açar. Dosyana veya videona değişiklik uygulamadan önce adımları inceleyebilirsin.</p>
    </div>
  );
}
