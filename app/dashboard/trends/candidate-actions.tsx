"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changeCandidate } from "./actions";

export function CandidateActions({ id, status, projectTitle, projectId }: {
  id: string; status: string; projectTitle?: string; projectId?: string;
}) {
  const [error, submit, pending] = useActionState(changeCandidate.bind(null, id), "");
  const style = "rounded border border-border px-3 py-2 disabled:opacity-50";
  if (projectTitle) return <p role="status" className="rounded border border-accent p-3">
    Konu seçildi. Oluşturulan proje: <strong>{projectTitle}</strong>. <Link className="text-accent underline" href={"/dashboard/production?project="+projectId}>Konsept üret / Projeyi aç</Link>
  </p>;
  return <div>
    <form action={submit} className="flex flex-wrap gap-2 text-sm">
      <button className={style} disabled={pending || status === "SELECTED"} name="intent" value="select">Konuyu seç</button>
      <button className={style} disabled={pending || status === "REJECTED"} name="intent" value="reject">Reddet</button>
      <button className={style} disabled={pending || status === "SAVED"} name="intent" value="save">Kaydet</button>
    </form>
    <p role="status">{pending ? "Kaydediliyor…" : error}</p>
  </div>;
}
