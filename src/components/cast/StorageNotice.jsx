"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {meter} from "@/lib/packages/client.mjs";
import {threshold} from "@/lib/packages/gallery.mjs";
export default function StorageNotice(){
  const [level,setLevel]=useState(0);
  useEffect(()=>{
    let dead=false;
    const update=()=>meter().then(({used,quota})=>{if(!dead)setLevel(threshold(100*used/quota))}).catch(()=>{});
    update();
    window.addEventListener("cast-changed",update);window.addEventListener("focus",update);
    return ()=>{dead=true;window.removeEventListener("cast-changed",update);window.removeEventListener("focus",update)};
  },[]);
  if(!level)return null;
  return <div role="alert" className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
    {level===100?"Image storage full. New uploads paused.":level+"% image storage threshold reached."} <Link href="/storage" className="font-semibold underline">View storage</Link>
  </div>;
}
