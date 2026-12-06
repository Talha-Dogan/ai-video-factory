"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight, Bell, ChevronRight, Clapperboard, Globe2, Menu, Moon,
  PanelLeftClose, PanelLeftOpen, PanelRight, Plus, Search, Settings, Sparkles, Sun, X,
} from "lucide-react";
import { logoutAction } from "@/lib/auth/actions";
import { DASHBOARD_THEME_COOKIE, type DashboardTheme } from "@/lib/dashboard-theme";
import { NAV_ITEMS } from "@/lib/nav";
import { StudioAssistant } from "./studio-assistant";
import { creationModes, sampleCreditBalance, sampleVideoCost, studioHome } from "./studio-data";
import { Modal } from "./ui";

function navItem(href: string, label: string) {
  const item = NAV_ITEMS.find((candidate) => candidate.href === href);
  return item ? { ...item, label } : undefined;
}
const primaryLinks = [
  navItem("/dashboard/overview", "Ana Sayfa"),
  navItem("/dashboard/production", "Videolarım"),
  navItem("/dashboard/trends", "İçerik / Yayın"),
  navItem("/dashboard/library", "Kütüphane"),
].filter((item): item is NonNullable<typeof item> => !!item);
const searchLinks = [
  ...primaryLinks,
  ...creationModes,
  ...NAV_ITEMS.filter((item) => !primaryLinks.some(({ href }) => href === item.href)),
];
const searchKeywords: Record<string, string> = {
  "/dashboard/production": "proje taslak montaj render mp4 çıktı",
  "/dashboard/trends": "trend içerik yayın",
  "/dashboard/library": "kütüphane video",
};
const wideScreen = "(min-width: 1280px)";
type Dialog = "menu" | "search" | "credit" | "alerts" | "account" | "language";
type Notice = { id: string; message: string; time: string; projectId: string | null };

function subscribeToWidth(update: () => void) {
  const query = matchMedia(wideScreen);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

function saveTheme(theme: DashboardTheme) {
  document.cookie = DASHBOARD_THEME_COOKIE + "=" + theme + "; Path=/dashboard; Max-Age=31536000; SameSite=Lax";
}

function StudioSearch({ close }: { close: () => void }) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLocaleLowerCase("tr");
  const results = searchLinks.filter(({ label, href }) => (label + " " + (searchKeywords[href] ?? "")).toLocaleLowerCase("tr").includes(normalized));
  return (
    <Modal title="Araç ve sayfa ara" close={close} initialFocus="#studio-search-input">
      <input id="studio-search-input" type="search" value={query} placeholder="Örn. altyazı, render, kütüphane" onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && results.length) {
            event.preventDefault();
            document.querySelector<HTMLAnchorElement>(".studio-search-results a")?.focus();
          }
        }} />
      <div className="studio-search-results">
        {results.map(({ href, label }) => <Link href={href} key={href} onClick={close}>{label}<ArrowUpRight /></Link>)}
        {!results.length && <p role="status">Eşleşen araç veya sayfa bulunamadı.</p>}
      </div>
    </Modal>
  );
}

export function Shell({
  name,
  initialTheme,
  notices,
  children,
}: {
  name: string;
  initialTheme: DashboardTheme;
  notices: Notice[] | null;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const wide = useSyncExternalStore(subscribeToWidth, () => matchMedia(wideScreen).matches, () => false);
  const [dialog, setDialog] = useState<Dialog>();
  const [assistant, setAssistant] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const current = primaryLinks.find((item) => item.href === path) ?? NAV_ITEMS.find((item) => item.href === path);
  const close = () => setDialog(undefined);
  const initial = name.slice(0, 1).toLocaleUpperCase("tr");

  useEffect(() => {
    function searchShortcut(event: KeyboardEvent) {
      if (
        event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false])"))
      ) return;
      event.preventDefault();
      setDialog("search");
    }
    document.addEventListener("keydown", searchShortcut);
    return () => document.removeEventListener("keydown", searchShortcut);
  }, []);

  function openDialog(next: Dialog) {
    if (!wide) setAssistant(false);
    setDialog(next);
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    saveTheme(next);
  }

  const searchButton = (
    <button type="button" className="studio-search-button" title="Araç ve sayfa ara (/)" aria-label="Araç ve sayfa ara" onClick={() => openDialog("search")}>
      <Search /><span>Araç ve sayfa ara</span><kbd>/</kbd>
    </button>
  );

  const navigation = (
    <nav className="studio-nav" aria-label="Stüdyo menüsü">
      {primaryLinks.slice(0, 2).map(({ href, label, icon: Icon }) => (
        <Link href={href} key={href} aria-current={path === href ? "page" : undefined} onClick={close} aria-label={label} title={label}><Icon /><span>{label}</span></Link>
      ))}
      <button
        type="button"
        className="nav-create"
        aria-expanded={createOpen}
        aria-label="Oluştur"
        title="Oluştur"
        onClick={() => {
          setCreateOpen(collapsed && !dialog ? true : !createOpen);
          if (!dialog) setCollapsed(false);
        }}
      >
        <Plus /><span>Oluştur</span><ChevronRight className="menu-chevron" />
      </button>
      {createOpen && <div className="studio-subnav">{creationModes.map(({ href, label }) => <Link key={href} href={href} onClick={close}>{label}</Link>)}</div>}
      {primaryLinks.slice(2).map(({ href, label, icon: Icon }) => (
        <Link href={href} key={href} aria-current={path === href ? "page" : undefined} onClick={close} aria-label={label} title={label}><Icon /><span>{label}</span></Link>
      ))}
      <div className="studio-account-links">
        <button type="button" onClick={() => openDialog("account")} aria-label="Hesabım" title={name}><b className="avatar" aria-hidden="true">{initial}</b><span>{name}</span></button>
        <Link href="/dashboard/settings" aria-current={path === "/dashboard/settings" ? "page" : undefined} onClick={close} aria-label="Ayarlar" title="Ayarlar"><Settings /><span>Ayarlar</span></Link>
        <button type="button" onClick={() => openDialog("language")} aria-label="Dil" title="Dil"><Globe2 /><span>Dil</span><small>TR</small></button>
      </div>
    </nav>
  );

  return (
    <div
      className="factory studio-shell"
      data-theme={theme}
      data-collapsed={collapsed}
      onPlayCapture={(event) => {
        const playing = event.target;
        if (playing instanceof HTMLMediaElement) {
          event.currentTarget.querySelectorAll<HTMLMediaElement>("audio, video").forEach((media) => {
            if (media !== playing) media.pause();
          });
        }
      }}
    >
      <a className="skip" href="#content">İçeriğe geç</a>
      <aside className="side">
        <div className="studio-brand-row">
          <Link className="brand" href={studioHome} aria-label="AI Video Factory Studio"><Clapperboard /><span>Video Factory<small>Studio</small></span></Link>
          <button type="button" className="sidebar-toggle" aria-label={collapsed ? "Menüyü genişlet" : "Menüyü daralt"} title={collapsed ? "Menüyü genişlet" : "Menüyü daralt"} onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
        </div>
        {searchButton}
        {navigation}
      </aside>

      <div className="work">
        <header className="studio-topbar">
          <button type="button" className="top-menu" aria-label="Menüyü aç" onClick={() => openDialog("menu")}><Menu /></button>
          <span className="studio-current">{current?.label ?? "Stüdyo"}</span>
          <div className="studio-top-actions">
            <button type="button" className="credit-badge" aria-label="Kredi örneği, 30 kredi yaklaşık 6 video" onClick={() => openDialog("credit")}>
              <span className="credit-dot" aria-hidden="true" /><b>{sampleCreditBalance} kredi</b><span>≈ {sampleCreditBalance / sampleVideoCost} video</span><small>Örnek</small>
            </button>
            <button type="button" className="top-icon" aria-label="Bildirimler" title="Bildirimler" onClick={() => openDialog("alerts")}><Bell /></button>
            <button type="button" className="top-icon assistant-toggle" aria-label="Video Asistanı" title="Video Asistanı" aria-expanded={assistant} onClick={() => { close(); setAssistant(!assistant); }}><PanelRight /></button>
            <button type="button" className="top-icon" aria-label={theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"} title={theme === "dark" ? "Açık tema" : "Koyu tema"} onClick={toggleTheme}>{theme === "dark" ? <Sun /> : <Moon />}</button>
            <button type="button" className="profile-button" aria-label="Hesabım" title={name} onClick={() => openDialog("account")}><b className="avatar" aria-hidden="true">{initial}</b></button>
          </div>
        </header>

        <div className="studio-body" data-assistant={assistant && wide}>
          <main id="content" tabIndex={-1}>{children}</main>
          {assistant && wide && (
            <aside className="assistant-panel" aria-labelledby="assistant-heading">
              <div className="assistant-heading"><Sparkles /><h2 id="assistant-heading">Video Asistanı</h2><button type="button" aria-label="Asistanı kapat" onClick={() => setAssistant(false)}><X /></button></div>
              <StudioAssistant />
            </aside>
          )}
        </div>
      </div>

      {assistant && !wide && <Modal title="Video Asistanı" className="studio-drawer assistant-drawer" close={() => setAssistant(false)}><StudioAssistant onNavigate={() => setAssistant(false)} /></Modal>}
      {dialog === "menu" && <Modal title="Video Factory Studio" className="studio-drawer" close={close}>{searchButton}{navigation}</Modal>}
      {dialog === "search" && <StudioSearch close={close} />}
      {dialog === "credit" && <Modal title="Kredi görünümü" close={close}>
        <p><b>{sampleCreditBalance} örnek kredi ≈ {sampleCreditBalance / sampleVideoCost} standart video</b></p>
        <p>Bu örnekte 30 saniyelik video {sampleVideoCost} kredi, 60 saniyelik video {sampleVideoCost * 2} kredi. Taslak kaydı ücretsizdir.</p>
        <p className="sub">Gerçek bakiye bağlı değil. Üretim maliyetlerini Analitik’te sağlayıcı kullanımı olarak görebilirsin.</p>
        <Link className="btn" href="/dashboard/analytics" onClick={close}>Kullanımı incele <ArrowUpRight /></Link>
      </Modal>}
      {dialog === "alerts" && <Modal title="Bildirimler" close={close}>
        {!notices && <p role="alert">Bildirimler alınamadı. Sistem günlüklerinden tekrar kontrol et.</p>}
        {notices?.length === 0 && <p>Henüz uyarı veya hata bildirimi yok.</p>}
        {notices?.map((notice) => <Link className="row notice-row" key={notice.id} href={notice.projectId ? "/dashboard/production?project=" + notice.projectId : "/dashboard/logs"} onClick={close}>
          <Bell /><span>{notice.message}<small>{notice.time}</small></span>
        </Link>)}
        <Link className="link" href="/dashboard/logs" onClick={close}>Tüm günlükleri aç <ArrowUpRight /></Link>
      </Modal>}
      {dialog === "account" && <Modal title="Hesabım" close={close}>
        <div className="wrap"><b className="avatar" aria-hidden="true">{initial}</b><strong>{name}</strong></div>
        <Link className="btn" href="/dashboard/settings" onClick={close}>Ayarlar <Settings /></Link>
        <form action={logoutAction}><button type="submit">Çıkış yap</button></form>
      </Modal>}
      {dialog === "language" && <Modal title="Arayüz dili" close={close}>
        <div className="line"><span>Türkçe</span><b>Etkin</b></div>
        <div className="line"><span>English</span><small>Henüz kullanıma açık değil</small></div>
      </Modal>}
    </div>
  );
}
