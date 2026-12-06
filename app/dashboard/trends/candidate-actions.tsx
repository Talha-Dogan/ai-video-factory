"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changeCandidate } from "./actions";

export function CandidateActions({ id, status, projectTitle, projectId }: {
  id: string; status: string; projectTitle?: string; projectId?: string;
}) {
  const [error, submit, pending] = useActionState(changeCandidate.bind(null, id), "");
  const style = "rounded-md border border-border px-3 py-1.5 text-sm transition-colors hover:border-border-strong hover:bg-surface-2 disabled:opacity-50 disabled:hover:bg-transparent";
  if (projectTitle) return <p role="status" className="rounded-md border border-accent/40 bg-accent/10 p-3 text-sm text-text">
    Konu seçildi. Oluşturulan proje: <strong>{projectTitle}</strong>. <Link className="text-accent hover:underline" href={"/dashboard/production?project="+projectId}>Konsept üret / Projeyi aç</Link>
  </p>;
  return <div>
    <form action={submit} className="flex flex-wrap gap-2">
      <button className={style} disabled={pending || status === "SELECTED"} name="intent" value="select">Konuyu seç</button>
      <button className={style} disabled={pending || status === "REJECTED"} name="intent" value="reject">Reddet</button>
      <button className={style} disabled={pending || status === "SAVED"} name="intent" value="save">Kaydet</button>
    </form>
    {(pending || error) && <p role="status" className="mt-1.5 text-xs text-text-dim">{pending ? "Kaydediliyor…" : error}</p>}
  </div>;
}
