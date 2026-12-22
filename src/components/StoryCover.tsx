"use client";
import {useEffect,useState} from "react";
import {StudioImage} from "@/components/StudioImage";
import {findBlueprintForStory,readBlueprints} from "@/lib/blueprintStorage";
import type {Story} from "@/types/studio";
import type {BlueprintStory} from "@/types/blueprint";

export function useStoryCovers(){
  const [rows,setRows]=useState<BlueprintStory[]>([]);
  useEffect(()=>{
    let disposed=false;
    queueMicrotask(()=>{if(!disposed) setRows(readBlueprints());});
    return ()=>{disposed=true;};
  },[]);
  return (story:Story)=>findBlueprintForStory(rows,story)?.publishing.thumbnailDataUrl;
}
export function StoryCover({src,small=false}:{src?:string;small?:boolean}){
  return src ? <StudioImage src={src} alt="" className={small?"h-12 w-20 shrink-0 rounded-lg object-cover":"aspect-video w-full rounded-xl object-cover"}/> : null;
}
