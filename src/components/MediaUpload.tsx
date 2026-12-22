"use client";

import { useEffect, useRef, useState } from "react";
import { useStudio } from "@/context/StudioContext";

export function MediaUpload({owner,kind,onSave}:{owner:string;kind:"image"|"audio";onSave:(url:string,name:string)=>void}) {
  const {supabaseConnected,storySyncStatus} = useStudio();
  const [progress,setProgress] = useState<number|null>(null);
  const [error,setError] = useState("");
  const retry = useRef<File|null>(null);
  const xhr = useRef<XMLHttpRequest|null>(null);
  const latest = useRef(onSave);
  useEffect(()=>{ latest.current = onSave; },[onSave]);
  useEffect(()=>()=>{ xhr.current?.abort(); },[]);
  const accept = kind === "image" ? "image/jpeg,image/png,image/webp" : "audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/ogg";
  async function upload(file: File) {
    setError("");
    retry.current = null;
    if (!accept.split(",").includes(file.type) || !file.size || file.size > 3*1024*1024) {
      setError("Choose a supported " + kind + " file up to 3 MB."); return;
    }
    retry.current = file;
    if (!supabaseConnected && storySyncStatus !== "local") {
      setError("Wait for storage to connect, then retry."); return;
    }
    setProgress(0);
    try {
      if (!supabaseConnected) {
        if (file.size > 400*1024) throw Error("On-device limit is 400 KB. Connect cloud storage for larger files.");
        const url = await new Promise<string>((resolve,reject)=>{
          const reader = new FileReader();
          reader.onload = ()=>resolve(String(reader.result));
          reader.onerror = ()=>reject(Error("Unable to read file."));
          reader.readAsDataURL(file);
        });
        latest.current(url,file.name);
      } else {
        const url = await new Promise<string>((resolve,reject)=>{
          const req = new XMLHttpRequest();
          xhr.current = req;
          req.open("POST","/api/media?owner="+encodeURIComponent(owner));
          req.responseType="json";
          req.timeout=60000;
          req.upload.onprogress = e=>{ if(e.lengthComputable) setProgress(Math.round(100*e.loaded/e.total)); };
          req.onerror=req.ontimeout=()=>reject(Error("Upload interrupted. Retry."));
          req.onload=()=>req.status===200 && req.response?.url ? resolve(req.response.url) : reject(Error(req.response?.error || "Upload failed."));
          req.send(file);
        });
        latest.current(url,file.name);
      }
      retry.current = null;
    } catch(e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { setProgress(null); }
  }
  return <div className="space-y-2 text-xs min-w-0">
    <label className="block font-semibold">{kind==="image"?"Upload thumbnail":"Upload audio"} · {supabaseConnected?"3 MB":"400 KB local"}
      <input className="block w-full py-2 file:rounded-lg file:bg-blue-700 file:text-white file:px-3 file:py-2" type="file" accept={accept} disabled={progress!==null}
        onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void upload(file);}}/>
    </label>
    {progress!==null && <progress value={progress} max="100" aria-label="Uploading file"/>}
    {error && <p role="alert">{error} {<button type="button" className="underline min-h-11" onClick={()=>{if(retry.current)void upload(retry.current);else setError("");}}>{error.startsWith("Choose") ? "Dismiss" : "Retry upload"}</button>}</p>}
  </div>;
}
