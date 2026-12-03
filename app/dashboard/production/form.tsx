"use client";
import {useActionState} from "react";
import {productionAction} from "./actions";
export function ProductionForm({id,intent,title,children}:{id:string;intent:string;title:string;children?:React.ReactNode}){
  const [message,action,pending]=useActionState(productionAction.bind(null,id),"");
  return <form action={action} className="space-y-3"><input type="hidden" name="intent" value={intent}/>{children}
    <button disabled={pending} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50">{pending?"İşleniyor…":title}</button>
    {message && <p role="status" className="text-sm text-text-dim">{message}</p>}</form>;
}
