"use client";
import {useActionState} from "react";
import {createProjectAction} from "./actions";
export function NewProjectForm(){
  const [message,action,pending]=useActionState(createProjectAction,"");
  return <form action={action} className="space-y-3">
    <label className="block">
      <span>Hangi konuda video istiyorsun?</span>
      <textarea name="topic" rows={2} required minLength={3} maxLength={200}
        placeholder="Örn. Örümcekler ağlarını nasıl örer?"
        className="mt-1 w-full rounded border border-border bg-bg p-2"/>
    </label>
    <button disabled={pending} className="rounded bg-accent px-3 py-2 text-accent-foreground disabled:opacity-50">
      {pending?"Konsept ve senaryo üretiliyor…":"Konsept ve senaryo üret"}
    </button>
    {message && <p role="status" className="text-sm text-danger">{message}</p>}
  </form>;
}
