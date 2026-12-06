"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { ArrowRight, Check, ChevronDown, CircleAlert, Film, ImagePlus, Maximize2, Minimize2, Paperclip, Play, Plus, Sparkles, X } from "lucide-react";
import { createVideoDraft } from "@/app/dashboard/overview/actions";
import { Modal } from "./ui";
import { presets } from "@/lib/production/presets";
import { styleIds, styles, type StyleId } from "@/lib/production/styles";
import { examplePrompts, sampleVideoCost } from "./studio-data";

const templateCards = [
  { index: 0, clip: "/sibirya-kurdu-sesli.mp4#t=0", start: 0, end: 4, poster: "/tanitim/studio-dog-0.webp", prompt: 0 },
  { index: 1, clip: "/tanitim/tutulma-ornek.mp4#t=1", start: 1, end: 5, poster: "/tanitim/studio-eclipse-0.webp", prompt: 1 },
  { index: 3, clip: "/tanitim/tutulma-ornek.mp4#t=5", start: 5, end: 8.8, poster: "/tanitim/studio-eclipse-1.webp", prompt: 1 },
  { index: 4, clip: "/sibirya-kurdu-sesli.mp4#t=7", start: 7, end: 11, poster: "/tanitim/studio-dog-1.webp", prompt: 3 },
] as const;

function TemplatePreview({ item }: { item: typeof templateCards[number] }) {
  const preview = useRef<HTMLVideoElement>(null);
  const [requested, request] = useState(false);
  const [playing, setPlaying] = useState(false);

  const attachPreview = useCallback((video: HTMLVideoElement | null) => {
    preview.current = video;
    if (video) void video.play().catch(() => setPlaying(false));
  }, []);

  function play(manual = false) {
    if (!manual && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    request(true);
    const video = preview.current;
    if (video) void video.play().catch(() => setPlaying(false));
  }

  function pause() {
    preview.current?.pause();
  }

  return (
    <div className="template-media" style={{ backgroundImage: "url(" + item.poster + ")" }} onPointerEnter={(event) => { if (event.pointerType === "mouse") play(); }} onPointerLeave={pause}>
      {requested && (
        <video
          ref={attachPreview}
          src={item.clip}
          poster={item.poster}
          muted
          playsInline
          aria-hidden="true"
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setPlaying(false)}
          onEnded={(event) => {
            event.currentTarget.currentTime = item.start;
            void event.currentTarget.play().catch(() => setPlaying(false));
          }}
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            if (video.currentTime >= item.end || video.currentTime < item.start) video.currentTime = item.start;
          }}
          className={playing ? "visible-preview" : undefined}
        />
      )}
      <button
        type="button"
        className="preview-toggle"
        aria-label={presets[item.index].name + (playing ? " önizlemesini duraklat" : " önizlemesini oynat")}
        onClick={() => { if (playing) pause(); else play(true); }}
      >
        {playing ? <span aria-hidden="true">Ⅱ</span> : <Play aria-hidden="true" />}
      </button>
    </div>
  );
}

export function StudioComposer({ model }: { model: string | null }) {
  const mode = useSearchParams().get("mode");
  const imageMode = mode === "image";
  const textArea = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [duration, setDuration] = useState<5 | 30 | 60>(30);
  const [ratio, setRatio] = useState("9:16");
  const [style, setStyle] = useState<StyleId>("ocean");
  const [template, setTemplate] = useState(-1);
  const [expanded, setExpanded] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  const [planError, setPlanError] = useState("");
  const [toast, setToast] = useState("");
  const [pending, start] = useTransition();

  const selectedDuration = imageMode ? 5 : duration;
  const selectedRatio = mode === "reels" ? "9:16" : ratio;
  const supported = !imageMode && files.length === 0 && selectedDuration !== 5 && selectedRatio === "9:16";
  const cost = sampleVideoCost * (selectedDuration === 60 ? 2 : 1);

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!incoming.length) return;
    if (files.length + incoming.length > 3) {
      setAttachmentError("En fazla 3 referans ekleyebilirsin.");
      return;
    }
    if (incoming.some((file) => !/^(image|video|audio)\//.test(file.type) || file.size > 25 * 1024 * 1024)) {
      setAttachmentError("25 MB’a kadar görsel, ses veya video dosyası seç.");
      return;
    }
    setAttachmentError("");
    setFiles([...files, ...incoming]);
  }

  function fill(text: string) {
    setPrompt(text);
    requestAnimationFrame(() => textArea.current?.focus());
  }

  function applyTemplate(index: number, example: number) {
    const preset = presets[index];
    setTemplate(index);
    setStyle(preset.style);
    setDuration(preset.duration);
    if (!prompt.trim()) fill(examplePrompts[example].text);
    else textArea.current?.focus();
  }

  function openPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (prompt.trim().length < 12) return;
    setPlanError("");
    setRequestId(crypto.randomUUID());
  }

  function confirmDraft() {
    if (!supported || pending) return;
    start(async () => {
      setPlanError("");
      try {
        const result = await createVideoDraft({
          prompt, requestId, design: { kind: "studio-v1", duration: selectedDuration, style, template },
        });
        if ("error" in result) {
          setPlanError(result.error ?? "Taslak kaydedilemedi.");
          return;
        }
        setRequestId("");
        setPrompt("");
        setToast(result.id);
      } catch {
        setPlanError("Bağlantı koptu. Yazdıkların burada duruyor, tekrar deneyebilirsin.");
      }
    });
  }

  return (
    <>
      <section className="creation-section" aria-labelledby="creation-heading">
        <header className="creation-heading">
          <h1 id="creation-heading">Hayal et. Yaz.<br /> <span>Videonu oluştur.</span></h1>
          <p>Fikrini tarif et, şablonunu seç ve üretim planını hazırla.</p>
        </header>

        <form className="composer" onSubmit={openPlan}>
          <div className="composer-input">
            <label className="sr-only" htmlFor="video-prompt">Video fikrin</label>
            <textarea
              ref={textArea}
              id="video-prompt"
              name="prompt"
              placeholder={imageMode ? "Fotoğrafta nasıl bir hareket hayal ediyorsun?" : "Nasıl bir video yapmak istiyorsun?"}
              rows={expanded ? 8 : 4}
              maxLength={2000}
              minLength={12}
              required
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
            />
            <button type="button" className="composer-expand" aria-expanded={expanded} aria-label={expanded ? "Metin alanını daralt" : "Metin alanını büyüt"} onClick={() => setExpanded(!expanded)}>
              {expanded ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>

          {files.length > 0 && <ul className="composer-files" aria-label="Yerel referans dosyaları">
            {files.map((file, index) => (
              <li key={file.name + index}><Paperclip /><span>{file.name}</span><button type="button" aria-label={file.name + " dosyasını kaldır"} onClick={() => setFiles(files.filter((_, position) => position !== index))}><X /></button></li>
            ))}
          </ul>}
          {attachmentError && <p className="composer-error" role="alert"><CircleAlert /> {attachmentError}</p>}
          {imageMode && <p className="composer-note"><ImagePlus /> Görselden video · Plan önizlemesi</p>}

          <div className="composer-toolbar">
            <div className="composer-settings">
              <input ref={fileInput} type="file" accept="image/*,video/*,audio/*" multiple hidden onChange={addFiles} />
              <button className="composer-attach" type="button" aria-label="Görsel, video veya ses referansı ekle" title="Referans ekle" onClick={() => fileInput.current?.click()}><Plus /></button>
              <label className="select-chip">
                <span className="sr-only">Süre</span>
                <select value={selectedDuration} disabled={imageMode} onChange={(event) => setDuration(Number(event.target.value) as 5 | 30 | 60)}>
                  <option value={5}>5 sn</option><option value={30}>30 sn</option><option value={60}>60 sn</option>
                </select>
                <ChevronDown aria-hidden="true" />
              </label>
              <label className="select-chip">
                <span className="sr-only">En-boy oranı</span>
                <select value={selectedRatio} disabled={mode === "reels"} onChange={(event) => setRatio(event.target.value)}>
                  <option>9:16</option><option>1:1</option><option>16:9</option>
                </select>
                <ChevronDown aria-hidden="true" />
              </label>
              <label className="select-chip">
                <span className="sr-only">Görsel stil</span>
                <select value={style} onChange={(event) => { setStyle(event.target.value as StyleId); setTemplate(-1); }}>
                  {styleIds.map((id) => <option key={id} value={id}>{styles[id].name}</option>)}
                </select>
                <ChevronDown aria-hidden="true" />
              </label>
              <details className="model-options">
                <summary className="model-chip">Model <ChevronDown aria-hidden="true" /></summary>
                <div className="model-menu">
                  <strong>{model ?? "Model yapılandırılmamış"}</strong>
                  <small>İçerik planında kullanılan stüdyo modeli</small>
                  <Link className="link" href="/dashboard/settings#models">Modeli değiştir <ArrowRight /></Link>
                </div>
              </details>
            </div>
            <button className="primary create-button" type="submit" disabled={prompt.trim().length < 12 || pending}><Sparkles /> Oluştur</button>
          </div>
        </form>
        <div className="composer-details">
          <span>{template >= 0 ? presets[template].name + " · " : ""}{model ? "Stüdyo modeli ayarlı" : "Model, API Ayarları’ndan seçilir"}</span>
          <span>Üretim örneği <b>{cost} kredi</b> · Taslak ücretsiz</span>
        </div>

        <div className="prompt-examples" aria-label="Örnek video fikirleri">
          {examplePrompts.map((example) => <button key={example.label} type="button" onClick={() => fill(example.text)}>{example.label} <ArrowRight /></button>)}
        </div>
      </section>

      <section className="studio-templates" id="studio-templates" aria-labelledby="template-title">
        <header className="line"><div><h2 id="template-title">Bir şablonla başla</h2><p className="sub">Örnek kurguları izle, süreyi ve stili taslağına aktar.</p></div><Link className="link" href="/dashboard/trends">Trendleri keşfet <ArrowRight /></Link></header>
        <div className="template-track">
          {templateCards.map((item) => (
            <article key={item.index} className="template-card" data-selected={template === item.index}>
              <TemplatePreview item={item} />
              <button type="button" className="template-apply" aria-pressed={template === item.index} onClick={() => applyTemplate(item.index, item.prompt)}>
                <span><strong>{presets[item.index].name}</strong><small>{presets[item.index].group} · {presets[item.index].duration} sn</small></span>
                {template === item.index ? <Check /> : <ArrowRight />}
              </button>
            </article>
          ))}
        </div>
      </section>

      {requestId && <Modal title="Üretim planı" close={() => { if (!pending) setRequestId(""); }}>
        <p className="plan-prompt">{prompt}</p>
        <div className="line plan-specs">
          <span><Film /> {selectedDuration} sn · {selectedRatio} · {styles[style].name}</span>
          <span>{model ?? "Model yapılandırılmamış"}</span>
        </div>
        <p><b>Taslak kaydı · 0 kredi</b></p>
        <p className="sub">Örnek üretim maliyeti {cost} kredi. Projeden üretime geçişte, yapılandırılmış API sağlayıcıların kullanım ücreti geçerlidir.</p>
        {!supported && <p className="composer-error" role="status">Bu ayarlar plan örneğidir. Taslak kaydı için referans dosyalarını kaldırıp metin modunda 30 veya 60 sn ve 9:16 seç.</p>}
        {planError && <p className="composer-error" role="alert">{planError}</p>}
        <button type="button" className="primary" disabled={!supported || pending} onClick={confirmDraft}>
          {pending ? "Taslak oluşturuluyor…" : "Onayla ve taslağı oluştur"}
        </button>
      </Modal>}
      {toast && <div className="studio-toast">
        <Check aria-hidden="true" />
        <div><p role="status">Video taslağın hazır.</p><Link className="link" href={"/dashboard/production?project=" + toast}>Projeyi aç <ArrowRight /></Link></div>
        <button type="button" aria-label="Bildirimi kapat" onClick={() => setToast("")}><X /></button>
      </div>}
    </>
  );
}
