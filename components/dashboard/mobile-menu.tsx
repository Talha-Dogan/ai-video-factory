"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { NAV_ITEMS } from "@/lib/nav";

export function MobileMenu() {
  const dialog = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  return <div className="md:hidden">
    <button aria-label="Menüyü aç" aria-haspopup="dialog" className="grid size-11 place-items-center" onClick={() => dialog.current?.showModal()}><Menu /></button>
    <dialog ref={dialog} aria-label="Panel menüsü" className="m-0 h-dvh max-h-dvh w-80 bg-surface p-4 text-text backdrop:bg-black/70"
      onClick={e => {if (e.clientX > e.currentTarget.getBoundingClientRect().right) dialog.current?.close();}}>
      <div className="flex items-center justify-between pl-3 font-semibold">AI Video Factory
        <button aria-label="Menüyü kapat" className="p-3" onClick={() => dialog.current?.close()}><X /></button>
      </div>
      <nav>{NAV_ITEMS.map(({href,label,icon:Icon}) =>
        <Link key={href} href={href} aria-current={path===href?"page":undefined} onClick={()=>dialog.current?.close()}
          className="flex min-h-12 items-center gap-3 rounded-lg px-3 aria-[current=page]:bg-surface-2 aria-[current=page]:text-accent">
          <Icon size={18}/>{label}
        </Link>)}</nav>
    </dialog>
  </div>;
}
