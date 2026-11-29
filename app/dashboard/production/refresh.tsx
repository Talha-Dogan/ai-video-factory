"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
export function RenderRefresh({active}:{active:boolean}){
  const router=useRouter();
  useEffect(()=>{
    if(!active)return;
    const interval=setInterval(()=>{if(!document.hidden)router.refresh();},3500);
    return ()=>clearInterval(interval);
  },[active,router]);
  return null;
}
