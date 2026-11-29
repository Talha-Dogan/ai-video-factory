"use client";
import { useFormStatus } from "react-dom";
export function ScanButton({text}: {text:string}) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className="rounded border border-border px-3 py-1 text-accent disabled:opacity-50">{pending ? "Taranıyor…" : text}</button>;
}
