"use client";
import { useFormStatus } from "react-dom";
export function ScanButton({text}: {text:string}) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className="rounded-md border border-accent/40 px-3 py-1.5 text-sm text-accent transition-colors hover:bg-accent/10 disabled:opacity-50">{pending ? "Taranıyor…" : text}</button>;
}
