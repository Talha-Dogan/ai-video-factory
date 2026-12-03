"use client";
import {useState} from "react";
import {ProductionForm} from "./form";
import {StylePicker} from "./style-picker";
import type {AnimateStyleId} from "@/lib/production/animate-styles";

export function RestyleForm({id, initial}:{id:string; initial:AnimateStyleId}){
  const [style,setStyle]=useState(initial);
  return <ProductionForm id={id} intent="restyle" title="Bu stille yeniden üret (aynı ses)">
    <StylePicker name="style" value={style} onChange={setStyle} layoutId="restyle-style"/>
  </ProductionForm>;
}
