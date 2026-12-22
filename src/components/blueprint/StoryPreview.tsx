"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Download,FileArchive,ImagePlus,ZoomIn} from "lucide-react";
import {StudioImage} from "@/components/StudioImage";
import {Modal,primaryBtnClass,secondaryBtnClass,inputClass} from "@/components/ui/StudioUI";
import type {BlueprintStory} from "@/types/blueprint";
import {openStory,compress,missingFields,accept,maxTotal,maxFile} from "@/lib/storyPreview.mjs";

type Picture={path:string;url:string;size:number};
export function StoryPreview({raw,setRaw,preview,local,ai,busy,children}:{
  raw:string;setRaw:(text:string)=>void;preview:BlueprintStory|null;
  local:(text:string)=>void;ai:()=>void;busy:boolean;children:ReactNode;
}){
  const [pics,setPics]=useState<Picture[]>([]);
  const [zoom,setZoom]=useState<Picture|null>(null);
  const [error,setError]=useState("");
  const [working,setWorking]=useState("");
  const [review,setReview]=useState(false);
  const urls=useRef(new Set<string>());
  useEffect(()=>{
    const live=urls.current;
    return ()=>{for(const url of live)URL.revokeObjectURL(url);live.clear()};
  },[]);
  const gaps:string[]=preview?missingFields(raw,preview,pics.map(p=>p.path)):[];
  const blocked=busy||!!working;
  async function read(files:File[],story:boolean){
    if(!files.length)return;
    setError("");setWorking("Reading files…");
    const next:Picture[]=[];
    const live=urls.current;
    try{
      if(files.length>256||files.reduce((n,f)=>n+f.size,0)>maxTotal)throw Error("Choose up to 64 MB at a time.");
      const source=story?await openStory(files[0]):null;
      const count=source?source.pictures.length:files.length;
      for(let i=0;i<count;i++){
        if(!source&&files[i].size>maxFile)throw Error("Each source image must be under 24 MB.");
        setWorking("Optimizing image "+(i+1)+" of "+count+"…");
        const path=source?source.pictures[i].path:files[i].name;
        const data=source?source.pictures[i].data:new Uint8Array(await files[i].arrayBuffer());
        const bytes=await compress(path,data);
        if(live!==urls.current || !mounted.current)return;
        const blob=new Blob([new Uint8Array(bytes)],{type:"image/webp"});
        const url=URL.createObjectURL(blob);
        live.add(url);next.push({url,path,size:blob.size});
      }
      if(!mounted.current)return;
      if(source){
        local(source.markdown);setRaw(source.markdown);setReview(true);
        for(const p of pics){URL.revokeObjectURL(p.url);live.delete(p.url)}
        setPics(next);
      }else setPics([...pics,...next]);
    }catch(e){
      for(const p of next){URL.revokeObjectURL(p.url);live.delete(p.url)}
      setError(e instanceof Error?e.message:"Could not open the file.");
    }finally{setWorking("")}
  }
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
  return <div className="grid min-w-0 gap-4 text-sm">
    {!preview && <>
      <label className="relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-blue-500 bg-blue-500/5 p-4 text-center focus-within:ring-2">
        <FileArchive size={24}/><strong>Choose Markdown or ZIP</strong>
        <span className="text-xs text-[var(--text-muted)]">One story file and optional JPG, PNG or WebP images</span>
        <input aria-label="Choose story file" type="file" accept=".md,.markdown,.txt,.zip" className="absolute inset-0 w-full cursor-pointer opacity-0" disabled={blocked}
          onChange={e=>{void read(Array.from(e.target.files||[]),true);e.target.value=""}}/>
      </label>
      <label className="grid gap-2 font-medium">Or paste Markdown
        <textarea disabled={blocked} className={inputClass+" min-h-36 font-mono text-sm"} placeholder={"# Story title\n## Story Overview\n- **Full Concept:** …"} value={raw} onChange={e=>setRaw(e.target.value)}/>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className={primaryBtnClass} disabled={blocked||!raw.trim()} onClick={()=>{local(raw);setReview(true)}}>Preview on device</button>
        <button className={secondaryBtnClass} disabled={blocked||!raw.trim()} onClick={()=>{setReview(true);ai()}}>{busy?"Extracting…":"Extract with AI"}</button>
      </div>
      <p className="text-xs text-[var(--text-muted)]">AI extraction sends the story text to the configured AI service. Images stay on this device.</p>
    </>}
    {working&&<p role="status">{working}</p>}
    {error&&<p role="alert" className="break-words text-red-700 dark:text-red-300">{error}</p>}
    {(preview||pics.length>0)&&<section className="grid min-w-0 gap-2 rounded-xl border border-[var(--border-card)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong>References ({pics.length})</strong>
        <label className={secondaryBtnClass+" relative min-h-11 cursor-pointer focus-within:ring-2"}><ImagePlus size={16}/>Add images
          <input type="file" aria-label="Add images" multiple accept={accept} className="absolute inset-0 w-full cursor-pointer opacity-0" disabled={blocked} onChange={e=>{void read(Array.from(e.target.files||[]),false);e.target.value=""}}/>
        </label>
      </div>
      <p className="text-xs leading-5">Images won’t be saved with the story. Download them before closing.</p>
      <div className="grid max-h-[38dvh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">{pics.map(p=><div key={p.url} className="min-w-0">
        <button className="relative block w-full" aria-label={"Zoom "+p.path} onClick={()=>setZoom(p)}>
          <StudioImage src={p.url} alt={p.path} className="aspect-square w-full rounded-xl bg-slate-500/10 object-contain"/>
          <ZoomIn className="absolute bottom-1 right-1 rounded-full bg-black/70 p-1 text-white" size={26}/>
        </button>
        <p className="truncate pt-1 text-xs">{p.path.split("/").pop()}</p>
        <a className="flex min-h-11 flex-wrap items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300" href={p.url} download={p.path.split("/").pop()?.replace(/\.[^.]+$/,".webp")} aria-label={"Download "+p.path}><Download size={16}/>Save · {Math.ceil(p.size/1024)} KB</a>
      </div>)}</div>
    </section>}
    {preview&&<fieldset disabled={blocked} className="min-w-0 space-y-3">
      {gaps.length>0&&<p className="break-words rounded-xl bg-amber-500/10 p-3">Missing · {gaps.join(", ")}</p>}
      {children}
    </fieldset>}
    <Modal open={!!preview&&review&&gaps.length>0} title="Missing information" onClose={()=>setReview(false)}>
      <p className="mb-3 break-words">{gaps.join(", ")}</p>
      <p className="mb-4 text-sm">Review the preview or finish the story later in the editor.</p>
      <button className={primaryBtnClass} onClick={()=>setReview(false)}>Review details</button>
    </Modal>
    <Modal open={!!zoom} title="Reference image" onClose={()=>setZoom(null)}>
      {zoom&&<div className="max-h-[70dvh] overflow-auto"><StudioImage src={zoom.url} alt={zoom.path} className="h-auto w-full object-contain"/></div>}
    </Modal>
  </div>
}
