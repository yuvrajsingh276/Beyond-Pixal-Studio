"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {UploadCloud,ChevronRight} from "lucide-react";
import {useStudio} from "@/context/StudioContext";
import {Modal,Card,PageHeader,inputClass as input,primaryBtnClass as primary,secondaryBtnClass as btn} from "@/components/ui/StudioUI";
import {markdown,modes,normalize,text,isOT,check} from "@/lib/packages/core.mjs";
import {assign,attach,infer,pack,readFiles,maxFile} from "@/lib/packages/archive.mjs";
import {cover,groupDesigns} from "@/lib/packages/gallery.mjs";
import {accept,optimize,compress} from "@/lib/packages/images.mjs";
import {rename,prepare} from "@/lib/packages/versions.mjs";
import {load,save,bytes,draft} from "@/lib/packages/client.mjs";
import {example,template,character,prompt} from "@/lib/packages/sample.mjs";
import {download,Thumb,Viewer} from "./Viewer";

const grid="grid grid-cols-2 gap-3 lg:grid-cols-4",row="flex flex-wrap gap-2 items-center",muted="text-sm text-[var(--text-muted)]";
function Json({value}){return <pre className="whitespace-pre-wrap break-all rounded-xl bg-slate-500/10 p-3 text-xs leading-5">{JSON.stringify(value,null,2)}</pre>}
function Fields({data}){
  return <dl className="grid gap-3 text-sm">{Object.entries(data).filter(([,v])=>v!=null&&v!==""&&(!Array.isArray(v)||v.length)).map(([key,v])=><div key={key}>
    <dt className="font-semibold capitalize">{key.replaceAll("_"," ")}</dt>
    <dd className="whitespace-pre-wrap text-[var(--text-muted)]">{Array.isArray(v)&&v.every(t=>typeof t!=="object")?v.join(" · "):typeof v==="object"?<Json value={v}/>:String(v)}</dd>
  </div>)}</dl>
}
function Panel({title,children,open=false}){
  return <details open={open} className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]">
    <summary className="cursor-pointer p-4 font-semibold">{title}</summary>
    <div className="space-y-3 px-4 pb-4">{children}</div>
  </details>;
}
export default function Page(){
  const {hydrated,currentUser,isAdmin,adminViewFilter}=useStudio();
  const [channel,setChannel]=useState("");
  const owner=isAdmin?channel||adminViewFilter:currentUser;
  if(!hydrated)return <p>Loading workspace…</p>;
  if(!["Advit","Shuvashish"].includes(owner))return <Card className="space-y-3 p-4"><h1>Import Story</h1><p>Choose a channel for this import.</p>{["Shuvashish","Advit"].map(o=><button className={btn} key={o} onClick={()=>setChannel(o)}>{o}</button>)}</Card>;
  return <Workspace owner={owner} key={owner}/>;
}
function Workspace({owner}){
  const [db,setDb]=useState(null),[work,setWork]=useState(null),[source,setSource]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(""),[notice,setNotice]=useState(""),[file,setFile]=useState(null),[editor,setEditor]=useState(null),[selected,setSelected]=useState(0),[resume,setResume]=useState(null),[retry,setRetry]=useState(false);
  const [missing,setMissing]=useState([]),[format,setFormat]=useState(""),[approved,setApproved]=useState(false),[decision,setDecision]=useState(""),[schedule,setSchedule]=useState(false);
  const [extraName,setExtraName]=useState("");
  const designs=db?.designs;
  const channel=useMemo(()=>groupDesigns(designs||[]),[designs]);
  const rows=db?.rows,record=rows?.[selected],raw=work?.doc,choices=work?.choices,blobs=work?.blobs;
  useEffect(()=>{
    let dead=false;
    load(owner).then(async data=>{
      if(dead)return;
      setDb(data);
      const params=new URLSearchParams(location.search),id=params.get("report");
      setFormat(params.get("format")||"");
      const index=data.rows.findIndex(r=>r.story_key===params.get("story"));
      if(index>=0)setSelected(index);
      if(id){const n=data.rows.findIndex(r=>r.doc.project_id+"/"+r.revision===id);if(n>=0){setSelected(n);setNotice("Import complete · Revision "+data.rows[n].revision+" saved. View import report below.")}}
      try{const v=await draft(owner);if(!dead)setResume(v)}catch{if(!dead)setNotice("Local draft storage unavailable. Keep this tab open.")}
    }).catch(e=>{if(!dead)setError(e.message)});
    return ()=>{dead=true};
  },[owner]);
  useEffect(()=>{
    if(!work&&!source)return;
    const timer=setTimeout(()=>draft(owner,{work,source}).catch(()=>setNotice("Draft could not be saved on this device.")),600);
    return ()=>clearTimeout(timer);
  },[work,source,owner]);
  const preview=useMemo(()=>{
    if(!raw)return null;
    try{return prepare(raw,rows,choices,[...blobs.keys()],owner,designs)}catch(e){return {error:e.message}}
  },[raw,rows,choices,blobs,owner,designs]);
  const doc=preview?.doc||(!work&&record?.doc);
  const get=useCallback(async a=>blobs?.get(a.sha256)||bytes(owner,db?.local,doc?.project_id,a),[owner,db,doc,blobs]);
  async function run(fn,label="Reading…"){
    setError("");setBusy(label);setNotice("");
    try{await fn()}catch(e){setError(e.message);window.scrollTo(0,0)}finally{setBusy("")}
  }
  function show(a){run(async()=>{
    const b=await get(a);check(b,"Attach this file first.");
    setFile({a,b,url:a.type.startsWith("image/")?URL.createObjectURL(new Blob([b],{type:a.type})):""});
  },"Opening…")}
  async function begin(sourceData){
    const data=await optimize(sourceData);
    const untitled=!data.doc.title?.trim();
    if(untitled)data.doc.title="Untitled story";
    const {doc}=normalize(data.doc);
    for(const file of doc.pending_references||[])if(file.path&&!doc.assets.some(a=>a.path===file.path))doc.assets.push(file);
    doc.assets=assign(doc);
    if(isOT(doc)&&doc.enable_video_ai===true)doc.enable_video_ai=false;
    const matched={};
    for(const c of doc.characters){
      if(channel.has(c.character_id))continue;
      const same=[...channel.values()].filter(([v])=>!v.archived&&v.character.name.toLowerCase()===c.name.toLowerCase());
      if(same.length===1&&!doc.characters.some(x=>x.character_id===same[0][0].character.character_id)){
        const key=same[0][0].character.character_id;
        rename(doc,c.character_id,key);
      }
    }
    if(doc.characters.length===1)for(const a of doc.assets)if(!a.target)a.target=doc.characters[0].character_id;
    const review=prepare(doc,rows,matched,[...data.blobs.keys()],owner,designs);
    const gaps=[];
    if(untitled)gaps.push("Story title");
    if(!doc.synopsis&&!doc.overview)gaps.push("Story overview");
    if(!doc.scenes.length)gaps.push("Scenes");
    if(!doc.characters.length)gaps.push("Characters");
    if(!doc.script&&!doc.scenes.some(s=>s.narration||s.dialogue)&&doc.language!=="No Dialogue")gaps.push("Script");
    if(!doc.youtube?.title&&!doc.youtube?.description)gaps.push("YouTube metadata");
    for(const c of doc.characters)if(!doc.assets.some(a=>a.target===c.character_id)&&!channel.get(c.character_id)?.[0].assets.length)gaps.push(c.name+" reference");
    gaps.push(...review.missing);
    setMissing(gaps);setApproved(false);setDecision("");setSchedule(!!doc.upload_date);
    setExtraName("");setWork({...data,doc,choices:matched,reset:false});setRetry(false);setEditor(null);setResume(null);window.scrollTo(0,0);
  }
  function openFiles(files,paste=""){run(async()=>begin(await readFiles(files,paste)))}
  function patch(change){setWork({...work,doc:{...raw,...change}})}
  function choice(k,change){setWork({...work,choices:{...choices,[k]:{...choices[k],...change}}})}
  function updateAsset(i,change){patch({assets:raw.assets.map((a,j)=>i===j?{...a,...change}:a)})}
  function add(files,index){
    run(async()=>{
      const assets=structuredClone(raw.assets),next=new Map(blobs);
      for(const f of files){
        check(f.size<=maxFile,"24 MB maximum per file");
        const matches=assets.filter(a=>a.path.split("/").pop()===f.name&&!a.sha256);
        const a=index!=null?assets[index]:matches.length===1?matches[0]:infer(f.name);
        if(!assets.includes(a)){check(!assets.some(v=>v.path===a.path),"Use Replace or rename "+a.path);assets.push(a)}
        const output=await compress(f.name,new Uint8Array(await f.arrayBuffer()));
        const old=a.path;
        if(!/\.webp$/i.test(old))a.path=old.replace(/\.[^.]+$/,".webp");
        if(!a.target&&raw.characters.length===1)a.target=raw.characters[0].character_id;
        await attach(a,output,next);
        if(old!==a.path)a.source_path=old;
      }
      const copy=structuredClone(raw);
      for(const a of assets)if(a.source_path){
        const change=value=>{
          if(typeof value==="string")return value.replaceAll(a.source_path,a.path);
          if(value&&typeof value==="object")for(const key of Object.keys(value))value[key]=change(value[key]);
          return value;
        };
        change(copy);delete a.source_path;
      }
      setWork({...work,blobs:next,doc:{...copy,assets}});
    });
  }
  function confirm(){run(async()=>{
    setRetry(true);
    const incoming=structuredClone(raw);
    if(preview.prior?.doc.upload_date&&!schedule)incoming.saveAsDraft=true;
    if(incoming.deferReferences)for(const a of incoming.assets)if(preview.missing.includes(a.path))delete a.sha256;
    await save(owner,db.local,preview,incoming,choices,blobs,work.reset,setBusy);
    setSource("");setWork(null);await draft(owner,null).catch(()=>{});
    window.history.replaceState(null,"","?report="+encodeURIComponent(doc.project_id+"/"+preview.revision));window.location.reload();
  },"Saving…")}
  const targets=raw?.characters||[];
  const thumb=doc?.assets.find(a=>a.category==="Thumbnail")||doc?.assets.find(a=>a.type?.startsWith("image/"));

  const newNames=doc?.characters.filter(c=>!channel.has(c.character_id)).map(c=>c.name)||[];
  function includeCharacter(character){
    const id=character.character_id;
    if(raw.characters.some(c=>c.character_id===id))return;
    setApproved(false);
    patch({characters:[...raw.characters,character]});
    setExtraName("");
  }
  function addName(){
    const name=extraName.trim();
    if(!name)return;
    const existing=[...channel.values()].find(([v])=>v.character.name.toLowerCase()===name.toLowerCase());
    if(existing)includeCharacter(existing[0].character);
    else includeCharacter({character_id:crypto.randomUUID(),name});
  }
  function link(from,to){
    if(!to)return;
    const copy=structuredClone(raw);
    setApproved(false);
    rename(copy,from,to);
    copy.characters=copy.characters.map(c=>c.character_id===to?{character_id:to,name:channel.get(to)[0].character.name}:c);
    setWork({...work,doc:copy,choices:{...choices,[to]:{action:"reuse"}}});
  }
  return <div className="space-y-4 [overflow-wrap:anywhere]">
    <PageHeader title={work?"Import Preview":"Import Story"} subtitle={owner+" · "+(!db?"Checking storage…":db.local?"This device only · Cloud unavailable":"Private cloud · Drafts saved on this device")} actions={<Link href="/production" className={btn}>Production <ChevronRight size={16}/></Link>}/>
    <Modal open={!!missing.length} title="Missing information" onClose={()=>setMissing([])}>
      <p>You can import this story without these details.</p>
      <ul className="my-3 list-inside list-disc break-words">{missing.map((v,i)=><li key={i}>{v}</li>)}</ul>
      <div className={row}><button className={primary} onClick={()=>{setMissing([]);if(!preview?.missing?.length)setEditor(JSON.stringify(raw,null,2));else requestAnimationFrame(()=>document.getElementById("mapping")?.scrollIntoView())}}>Add now</button>
      <button className={btn} onClick={()=>{if(preview?.missing?.length)patch({deferReferences:true});setMissing([])}}>Add later</button></div>
    </Modal>
    {error&&<p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-600">{error} {!db&&<button onClick={()=>location.reload()}>Retry</button>}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-500/10 p-3">{notice}</p>}
    {busy&&<div role="status" className="sticky top-20 z-20 rounded-xl bg-blue-700 p-3 text-white">{busy}<progress className="block w-full"/></div>}
    {db&&<fieldset disabled={!!busy} className="min-w-0 space-y-4">
      {!work&&<>
        {resume&&<button className={btn} onClick={()=>{setWork(resume.work);setSchedule(!!resume.work?.doc?.upload_date);setSource(resume.source);setResume(null)}}>Resume saved draft</button>}
        <Card className="p-4 sm:p-5 space-y-4">
          <label className="relative flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-blue-500/40 bg-blue-500/5 p-4 text-center focus-within:ring-2 focus-within:ring-blue-500" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();openFiles([...e.dataTransfer.files],source)}}>
            <UploadCloud size={30} className="text-blue-500"/><strong>{format==="zip"?"Choose a ZIP package":format==="md"?"Choose Markdown and images":"Choose files or drop a package"}</strong>
            <span className={muted}>ZIP, Markdown or JSON with references<br/>24 MB per file · 64 MB total</span>
            <input aria-label="Choose story files" accept={format==="zip"?".zip,application/zip":".md,.json,.zip,image/png,image/jpeg,image/webp"} className="absolute inset-0 w-full cursor-pointer opacity-0" type="file" multiple onChange={e=>{if(e.target.files.length)openFiles([...e.target.files],source);e.target.value=""}}/>
          </label>
          <details><summary className="cursor-pointer py-2 font-semibold">Paste Markdown or JSON</summary>
            <textarea aria-label="Story source" className={input+" min-h-44 font-mono"} value={source} onChange={e=>setSource(e.target.value)} placeholder="---&#10;schema_version: &quot;1.0&quot;"/>
            <button className={primary} disabled={!source.trim()} onClick={()=>openFiles([],source)}>Preview story</button>
          </details>
          <div className={row}><button className={btn} onClick={()=>run(async()=>begin(await readFiles([new File([await example()],"sample.zip")])))}>Try example</button>
            <button className={btn} onClick={()=>run(async()=>{await navigator.clipboard.writeText(prompt);setNotice("ChatGPT story prompt copied")})}>Copy ChatGPT story prompt</button></div>
          <details><summary className="cursor-pointer py-2">Templates and example files</summary><div className={row}>
            <button className={btn} onClick={()=>download("story.md",markdown(template))}>Download blank story template</button>
            <button className={btn} onClick={()=>download("character.md",markdown(character))}>Download character template</button>
            <button className={btn} onClick={()=>run(async()=>download("OT-EP-001.zip",await example(),"application/zip"))}>Download example ZIP</button>
          </div></details>
        </Card>
        {record&&<label className="block font-semibold">Projects & revision history<select className={input} value={selected} onChange={e=>{setSelected(+e.target.value);setNotice("")}}>{rows.map(({doc:d,revision},i)=><option key={i} value={i}>{d.project_id} · {d.title} · v{revision}</option>)}</select></label>}
      </>}
      {work&&<>
        <Card className="p-4 sm:p-5 space-y-3">
          <label className="block">Story title<input className={input} value={raw.title} onChange={e=>patch({title:e.target.value})}/></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>Production mode<select className={input} value={raw.mode} onChange={e=>patch({mode:e.target.value})}>{modes.map(m=><option key={m} disabled={isOT(raw)&&!raw.enable_video_ai&&m===modes[2]}>{m}</option>)}</select></label>
            <label>Save as<select className={input} value={schedule?"schedule":"draft"} onChange={e=>{const yes=e.target.value==="schedule";setSchedule(yes);patch({saveAsDraft:!yes,upload_date:yes?raw.upload_date:undefined})}}><option value="draft">Draft</option><option value="schedule">Schedule</option></select></label>
            {schedule&&<label>Upload date<input required type="date" className={input} value={raw.upload_date||""} onChange={e=>patch({upload_date:e.target.value||undefined,saveAsDraft:false})}/></label>}
          </div>
          {isOT(raw)&&<label className="block"><input type="checkbox" checked={!!raw.enable_video_ai} onChange={e=>patch({enable_video_ai:e.target.checked||undefined})}/> Enable generative video for this episode</label>}
          {editor===null?<button className={btn} onClick={()=>setEditor(JSON.stringify(raw,null,2))}>Edit all fields</button>:<>
            <textarea className={input+" min-h-72 font-mono text-xs"} aria-label="Structured story JSON" value={editor} onChange={e=>setEditor(e.target.value)}/>
            <button className={btn} onClick={()=>run(async()=>{const {doc}=normalize(JSON.parse(editor));doc.assets=assign(doc);setWork({...work,doc,choices:{}});setApproved(false);setSchedule(!!doc.upload_date);setEditor(null)})}>Apply edits</button>
            <button className={btn} onClick={()=>setEditor(null)}>Discard edits</button></>}
        </Card>
        {preview.error&&<p role="alert">{preview.error}</p>}
      </>}
      {doc&&<Card className="p-4 sm:p-5 flex flex-wrap items-center gap-4">
        {thumb&&<div className="w-32"><Thumb asset={thumb} get={get} show={show}/></div>}
        <div className="min-w-0 flex-1 basis-52"><p className={muted}>{text(doc.series)||doc.project_id} · {doc.story_id} · Episode {text(doc.episode)||"—"}</p>
        <h2 className="text-xl font-bold">{doc.title}</h2>
        <p>{doc.characters.length} characters · {doc.scenes.length} scenes · {doc.scenes.flatMap(s=>s.shots).length} shots · {doc.assets.length} assets</p>
        <p className={muted}>{doc.duration_seconds}s · {doc.fps} FPS · {Math.round(doc.duration_seconds*doc.fps)} frames · {text(doc.resolution)}</p></div>
      </Card>}
      {work&&<>
        <Panel title="Add a character" open={!raw.characters.length}>
          <div className={row}>
            <input className={input+" flex-1 min-w-0"} aria-label="Character name" placeholder="Character name" value={extraName} maxLength={120} onChange={e=>setExtraName(e.target.value)}/>
            <button type="button" className={btn} disabled={!extraName.trim()} onClick={addName}>Add</button>
          </div>
          <div className={grid}>{[...channel.values()].map(([v])=>v).filter(v=>!v.archived&&!raw.characters.some(c=>c.character_id===v.character.character_id)&&v.character.name.toLowerCase().includes(extraName.trim().toLowerCase())).map(v=>
            <div key={v.character.character_id} className="min-w-0"><Thumb asset={cover(v)} get={get} show={()=>includeCharacter(v.character)}/><button className="w-full py-2 text-sm font-semibold" onClick={()=>includeCharacter(v.character)}>{v.character.name}</button></div>)}</div>
        </Panel>
        {raw.characters.map(c=>{
          const k=c.character_id,v=channel.get(k),ch=choices[k]||{};
          return <Panel key={k} title={c.name+(v?" · Existing character":" · New character")} open={!!v}>
            {!v&&<select aria-label={"Use existing for "+c.name} className={input} value="" onChange={e=>link(k,e.target.value)}>
              <option value="">Add as new or choose existing</option>{[...channel].filter(([id,items])=>!items[0].archived&&!raw.characters.some(ch=>ch.character_id===id)).map(([id,items])=><option key={id} value={id}>{items[0].character.name}</option>)}</select>}
            {v&&<><select aria-label={"Design action "+k} className={input} value={ch.action||""} onChange={e=>choice(k,{action:e.target.value})}>
              <option value="">Match by ID</option><option value="reuse">Use existing character</option><option value="update">Update all linked stories</option><option value="version">Keep previous stories unchanged</option><option value="separate">Create separate character</option>
            </select>
            {ch.action==="separate"?<input className={input} placeholder="New character ID" value={ch.id||""} onChange={e=>choice(k,{id:e.target.value})}/>:<select aria-label={"Version "+k} className={input} value={ch.version||c.version||v[0].character.version} onChange={e=>choice(k,{version:+e.target.value,action:ch.action||"reuse"})}>{v.map(({character:x})=><option key={x.version} value={x.version}>v{x.version} · {x.locked?"Locked":x.approved?"Approved":"Draft"}</option>)}</select>}</>}
            {(!v||["update","version","separate"].includes(ch.action))&&<label className="block"><input type="checkbox" checked={!!ch.lock} onChange={e=>choice(k,{lock:e.target.checked})}/> Approve and lock design</label>}
          </Panel>;
        })}
        {!!newNames.length&&<label className="block rounded-xl bg-blue-500/10 p-3"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/> Add to Character Library · {newNames.join(", ")}</label>}
        <div id="mapping"/>
        <Panel title={"Edit mapping · "+raw.assets.length+" files"} open={!!preview.missing?.length}>
          {raw.assets.map((a,i)=><div key={a.path} className="space-y-2 border-t border-slate-500/20 pt-3">
            <strong>{a.path}</strong>
            <div className="grid gap-2 sm:grid-cols-2">
              <select className={input} aria-label={"Target "+a.path} value={a.target||""} onChange={e=>updateAsset(i,{target:e.target.value,character_id:undefined,shot_id:undefined,scene_id:undefined,environment_id:undefined})}>
                <option value="">Choose character</option>{targets.map(c=><option key={c.character_id} value={c.character_id}>{c.name}</option>)}</select>
            </div>
            <label className="block text-sm">{preview.missing?.includes(a.path)?"Missing · Attach file":"Replace file"}<input className="block w-full py-2" type="file" accept={accept} onChange={e=>{if(e.target.files.length)add([...e.target.files],i);e.target.value=""}}/></label>
          </div>)}
          <label className="block font-semibold">Add references<input accept={accept} className="block w-full py-2 text-sm" type="file" multiple onChange={e=>{add([...e.target.files]);e.target.value=""}}/></label>
        </Panel>
        {preview.prior&&<Panel title={"Changes since v"+preview.prior.revision+" · "+(preview.differences.join(", ")||"No changes")} open>
          <div className={row}><button className={decision==="update"?primary:btn} onClick={()=>setDecision("update")}>Update existing story</button>
          <button className={btn} onClick={()=>{patch({story_id:raw.story_id.slice(0,46)+"-"+crypto.randomUUID().slice(0,8)});setDecision("copy")}}>Create new story</button></div>
          {preview.differences.map(k=><Panel key={k} title={k}><Json value={{before:preview.prior.doc[k],after:doc[k]}}/></Panel>)}
          <label><input type="checkbox" checked={work.reset} onChange={e=>setWork({...work,reset:e.target.checked})}/> Reset existing production progress and replace editor data</label>
        </Panel>}
        {doc&&<Card className="p-4 sm:p-5 space-y-2">
          {!!preview.missing.length&&<label className="block"><input type="checkbox" checked={!!raw.deferReferences} onChange={e=>patch({deferReferences:e.target.checked})}/> Attach missing images later</label>}
          <strong>{preview.tasks.length} planned tasks · {preview.missing.length} missing · {preview.duplicates.length} duplicate files</strong>
          {preview.warnings.map((v,i)=><p key={i} className={muted}>{v}</p>)}
          {preview.duplicates.length>0&&<p>Reusing file data for {preview.duplicates.join(", ")}</p>}
          {preview.issues.map(v=><p key={v} role="alert" className="font-semibold text-red-600">{v}</p>)}
        </Card>}
        <div className={row}>
          <button className={primary} disabled={(!!newNames.length&&!approved)||(schedule&&!raw.upload_date)||(!!preview.prior&&decision!=="update")||!!preview.error||!!preview.issues?.length||editor!==null} onClick={confirm}>{retry?"Retry failed uploads":"Confirm Import"}</button>
          <button className={btn} onClick={()=>{setWork(null);setSource("");setError("");setRetry(false);draft(owner,null).catch(()=>{})}}>Cancel Import</button>
        </div>
      </>}
      {!work&&record&&<>
        <div className={row}>
          <Link className={btn} href={"/stories/"+encodeURIComponent(record.story_key)}>Open story</Link>
          <button className={primary} onClick={()=>run(async()=>download(doc.story_id+".zip",await pack(doc,get),"application/zip"),"Collecting references…")}>Export complete project</button>
          <button className={btn} onClick={()=>download("story.md",markdown(doc))}>Markdown</button>
          <button className={btn} onClick={()=>download("story.json",JSON.stringify(doc,null,2))}>JSON</button>
          <button className={btn} onClick={()=>run(async()=>begin({doc,blobs:new Map()}))}>Edit or replace assets</button>
        </div>
        <label className="block font-semibold">Import updated version<input type="file" className="block w-full py-2 text-sm" multiple onChange={e=>{if(e.target.files.length)openFiles([...e.target.files]);e.target.value=""}}/></label>
        {doc.pending_references?.length>0&&<p role="status">{doc.pending_references.length} pending images · Use Edit or replace assets to finish attaching them.</p>}
        <Panel title="View import report"><p>{doc.project_id} · revision {record.revision} · {doc.mode}</p>
          <p>All {doc.assets.length} files linked. {doc.assets.length-new Set(doc.assets.map(a=>a.sha256)).size} repeated in this episode.</p>
          <Json value={doc.characters.map(c=>({id:c.character_id,version:c.version,locked:c.locked}))}/>
        </Panel>
      </>}
      {doc&&<>
        <Panel title="Episode characters" open>
          <div className={grid}>{doc.characters.map(c=>{
            const refs=doc.assets.filter(a=>a.target===c.character_id);
            const image=cover({character:c,assets:refs});
            return <div key={c.character_id} className="min-w-0 space-y-2">
              <Thumb asset={image} get={get} show={show}/>
              <strong className="block">{c.name}</strong>
              {refs.length>1&&<details><summary className="cursor-pointer py-2 text-sm">{refs.length} images</summary>
                {refs.filter(a=>a!==image).map(a=><Thumb key={a.path} asset={a} get={get} show={show}/>)}
              </details>}
            </div>;
          })}</div>
        </Panel>
        <Panel title="Scene timeline & storyboards" open>
          {doc.scenes.map(s=><Panel key={s.scene_id} title={s.scene_id+" · "+(text(s.title)||s.duration_seconds+"s")+" · "+s.start_seconds+"–"+s.end_seconds+"s"}>
            <div className="flex h-2 gap-1">{s.shots.map(q=><div key={q.shot_id} className="rounded-full bg-blue-500" style={{flex:q.duration_seconds}}/>)}</div>
            {s.shots.map(q=><div key={q.shot_id} className="space-y-2">
              <div className="max-w-48"><Thumb asset={doc.assets.find(a=>a.target===q.shot_id)} get={get} show={show}/></div>
              <details><summary className="cursor-pointer py-2">{q.shot_id} · {text(q.title)} · Frames {q.start_frame}–{q.end_frame}</summary><Fields data={q}/></details>
            </div>)}
            <details><summary>Scene details</summary><Fields data={{...s,shots:null}}/></details>
          </Panel>)}
        </Panel>
        <Panel title={"Asset library · "+doc.assets.length}><div className={grid}>{doc.assets.map(a=><div className="min-w-0" key={a.path}>
          <Thumb asset={a} get={get} show={show}/><button className="py-2 text-left text-sm underline" onClick={()=>show(a)}>{a.path}</button><p className={muted}>{a.target||"Episode"} · {a.category}</p>
        </div>)}</div></Panel>
        <Panel title="Environments & props">{[...doc.environments,...doc.props].map((v,i)=><Fields key={i} data={v}/>)}</Panel>
        <Panel title="Production details"><Fields data={{...doc,scenes:null,characters:null,assets:null,environments:null,props:null}}/></Panel>
      </>}
    </fieldset>}
    {file&&<Viewer file={file} onClose={()=>{if(file.url)URL.revokeObjectURL(file.url);setFile(null)}}/>}
  </div>;
}
