"use client";
import {useEffect,useRef,useState} from "react";
import {Modal,secondaryBtnClass as btn} from "@/components/ui/StudioUI";
import {ext} from "@/lib/packages/archive.mjs";
export function download(name,data,type="application/octet-stream"){
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement("a");a.href=url;a.download=name.split("/").pop();a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function Thumb({asset,get,show}){
  const [url,setUrl]=useState("");
  useEffect(()=>{
    let src,dead=false;
    if(asset?.type?.startsWith("image/"))get(asset).then(b=>{if(!dead&&b){src=URL.createObjectURL(new Blob([b],{type:asset.type}));setUrl(src)}}).catch(()=>{});
    return ()=>{dead=true;if(src)URL.revokeObjectURL(src)};
  },[asset,get]);
  if(!asset)return null;
  return <button type="button" onClick={()=>show(asset)} aria-label={"Preview "+asset.path} className="block w-full rounded-xl bg-slate-500/10 bg-contain bg-center bg-no-repeat aspect-video" style={{backgroundImage:url?"url("+url+")":undefined}}>{!url&&ext(asset.path).toUpperCase()}</button>;
}
export function Viewer({file,onClose}){
  const [zoom,setZoom]=useState(1),root=useRef(null);
  const {a,b,url}=file;
  return <Modal open title={a.path.split("/").pop()} onClose={onClose} maxWidth="max-w-4xl">
    <div className="space-y-3" ref={root}>
      {url?<div className="max-h-[58vh] overflow-auto"><div role="img" aria-label={a.path} style={{width:100*zoom+"%",height:48*zoom+"vh",background:"center / contain no-repeat url("+url+")"}}/></div>:<p>Open the downloaded file in its native application.</p>}
      <p>{a.category} · {ext(a.path).toUpperCase()} · {Math.ceil(a.size/1024)} KB</p>
      <div className="flex flex-wrap gap-2">{url&&<input aria-label="Zoom" type="range" min="1" max="5" step=".25" value={zoom} onChange={e=>setZoom(+e.target.value)}/>}
        <button className={btn} onClick={()=>root.current.requestFullscreen?.().catch(()=>{})}>Fullscreen</button>
        <button className={btn} onClick={()=>download(a.path,b,a.type)}>Download</button>
        <button className={btn} onClick={onClose}>Close</button>
      </div>
    </div>
  </Modal>;
}
