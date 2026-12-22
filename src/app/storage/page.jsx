"use client";
import {useEffect,useState} from "react";
import {HardDrive,ImageIcon,Users} from "lucide-react";
import {useStudio} from "@/context/StudioContext";
import {Card,PageHeader} from "@/components/ui/StudioUI";
import {gallery} from "@/lib/packages/client.mjs";
import {owners,stats} from "@/lib/packages/gallery.mjs";

function size(n){return n>=1e9?(n/1e9).toFixed(2)+" GB":n>=1e6?(n/1e6).toFixed(2)+" MB":Math.ceil(n/1000)+" KB"}
function List({title,rows}){
  return <Card className="space-y-3 p-4"><h2 className="font-bold">{title} ({rows.length})</h2>
    {!rows.length&&<p className="text-sm text-[var(--text-muted)]">No images to show.</p>}
    <div className="max-h-80 overflow-auto">{rows.map(a=><div key={a.owner+a.sha256} className="flex items-center justify-between gap-3 border-t border-slate-500/20 py-3 text-sm">
      <div className="min-w-0 break-words"><strong>{a.name}</strong><p className="text-xs text-[var(--text-muted)]">{a.owner} · {a.sha256.slice(0,8)}</p></div>
      <span className="shrink-0">{size(a.size)}</span></div>)}</div>
  </Card>;
}
export default function Page(){
  const {isAdmin,hydrated}=useStudio();
  const [data,setData]=useState(null),[error,setError]=useState("");
  useEffect(()=>{
    if(!hydrated||!isAdmin)return;
    let dead=false;
    const refresh=()=>Promise.all(owners.map(o=>gallery(o,true))).then(channels=>{
      if(!dead){setData({...stats(channels,channels[0].quota),local:channels[0].local});setError("")}
    }).catch(e=>{if(!dead)setError(e.message)});
    refresh();window.addEventListener("focus",refresh);
    return ()=>{dead=true;window.removeEventListener("focus",refresh)};
  },[hydrated,isAdmin]);
  if(hydrated&&!isAdmin)return <p>Storage management is available to the admin only.</p>;
  if(error)return <p role="alert">{error}</p>;
  if(!data)return <p>Checking storage…</p>;
  const {used,pct,quota,images,counts,alert}=data;
  return <div className="space-y-4">
    <PageHeader title="Storage" subtitle={(data.local?"This device only":"Supabase")+" · Reference images across both channels"}/>
    <Card className="space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-bold"><HardDrive size={20}/>{size(used)} of {size(quota)} used</h2>
      <progress className="block h-3 w-full accent-blue-600" value={Math.min(pct,100)} max={100}/>
      <div className="flex justify-between gap-2 text-sm"><span>{pct.toFixed(2)}% used</span><span>{size(Math.max(0,quota-used))} available</span></div>
      {!!alert&&<p role="alert">{alert===100?"Storage full. New image uploads paused.":alert+"% threshold reached. Space is running low."} No images will be deleted automatically.</p>}
      <p className="text-sm text-[var(--text-muted)]">Studio image budget only. Other buckets and pending uploads are excluded.</p>
      <div className="flex flex-wrap gap-5 text-sm"><span><Users size={16} className="inline"/> {counts.reduce((n,c)=>n+c.characters,0)} characters</span><span><ImageIcon size={16} className="inline"/> {images.length} images</span></div>
    </Card>
    <div className="grid gap-3 sm:grid-cols-2">{counts.map((c,i)=><Card key={c.owner} className="space-y-2 p-4"><h3 className="font-bold">Channel {i+1} · {c.owner}</h3><p>{size(c.bytes)} · {c.characters} characters · {c.images} images</p></Card>)}</div>
    <div className="grid gap-3 sm:grid-cols-2"><List title="Largest images" rows={images.slice(0,10)}/><List title="Unused in current cast" rows={images.filter(a=>!a.used)}/></div>
    <p className="text-sm text-[var(--text-muted)]">Previous revisions, unassigned images and archived references may still be needed. Nothing is removed automatically.</p>
  </div>;
}
