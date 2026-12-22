"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {UploadCloud,ChevronRight} from "lucide-react";
import {useStudio} from "@/context/StudioContext";
import {Card,PageHeader,inputClass as input,primaryBtnClass as primary,secondaryBtnClass as btn} from "@/components/ui/StudioUI";
import {categories,markdown,modes,normalize,text,isOT,check} from "@/lib/packages/core.mjs";
import {assign,attach,infer,pack,readFiles,maxFile} from "@/lib/packages/archive.mjs";
import {prepare,library} from "@/lib/packages/versions.mjs";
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
  const rows=db?.rows,record=rows?.[selected],raw=work?.doc,choices=work?.choices,blobs=work?.blobs;
  useEffect(()=>{
    let dead=false;
    load(owner).then(async data=>{
      if(dead)return;
      setDb(data);
      const params=new URLSearchParams(location.search),id=params.get("report");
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
    try{return prepare(raw,rows,choices,[...blobs.keys()],owner)}catch(e){return {error:e.message}}
  },[raw,rows,choices,blobs,owner]);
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
  function begin(data){
    const {doc}=normalize(data.doc);
    doc.assets=assign(doc);
    if(isOT(doc)&&doc.enable_video_ai===true)doc.enable_video_ai=false;
    setWork({...data,doc,choices:{},reset:false});setRetry(false);setEditor(null);setResume(null);window.scrollTo(0,0);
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
        await attach(a,new Uint8Array(await f.arrayBuffer()),next);
      }
      setWork({...work,blobs:next,doc:{...raw,assets}});
    });
  }
  function confirm(){run(async()=>{
    setRetry(true);
    await save(owner,db.local,preview,raw,choices,blobs,work.reset,setBusy);
    setSource("");setWork(null);await draft(owner,null).catch(()=>{});
    window.history.replaceState(null,"","?report="+encodeURIComponent(doc.project_id+"/"+preview.revision));window.location.reload();
  },"Saving…")}
  const targets=raw?[...raw.characters.map(c=>c.character_id),...raw.environments.map(e=>e.environment_id||e.id),...raw.props.map(p=>p.prop_id||p.id),...raw.scenes.flatMap(s=>[s.scene_id,...s.shots.map(q=>q.shot_id)])].filter(Boolean):[];
  const thumb=doc?.assets.find(a=>a.category==="Thumbnail")||doc?.assets.find(a=>a.type?.startsWith("image/"));
  const catalog=doc?library(rows,doc.project_id):null;
  return <div className="space-y-4 [overflow-wrap:anywhere]">
    <PageHeader title={work?"Import Preview":"Import Story"} subtitle={owner+" · "+(!db?"Checking storage…":db.local?"This device only · Cloud unavailable":"Private cloud · Drafts saved on this device")} actions={<Link href="/production" className={btn}>Production <ChevronRight size={16}/></Link>}/>
    {error&&<p role="alert" className="rounded-xl bg-red-500/10 p-4 text-red-600">{error} {!db&&<button onClick={()=>location.reload()}>Retry</button>}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-500/10 p-3">{notice}</p>}
    {busy&&<div role="status" className="sticky top-20 z-20 rounded-xl bg-blue-700 p-3 text-white">{busy}<progress className="block w-full"/></div>}
    {db&&<fieldset disabled={!!busy} className="min-w-0 space-y-4">
      {!work&&<>
        {resume&&<button className={btn} onClick={()=>{setWork(resume.work);setSource(resume.source);setResume(null)}}>Resume saved draft</button>}
        <Card className="p-4 sm:p-5 space-y-4">
          <label className="relative flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-blue-500/40 bg-blue-500/5 p-4 text-center focus-within:ring-2 focus-within:ring-blue-500" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();openFiles([...e.dataTransfer.files],source)}}>
            <UploadCloud size={30} className="text-blue-500"/><strong>Choose files or drop a package</strong>
            <span className={muted}>ZIP, Markdown or JSON with references<br/>24 MB per file · 64 MB total</span>
            <input aria-label="Choose story files" className="absolute inset-0 w-full cursor-pointer opacity-0" type="file" multiple onChange={e=>{if(e.target.files.length)openFiles([...e.target.files],source);e.target.value=""}}/>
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
            <label>Upload date (optional)<input type="date" className={input} value={raw.upload_date||""} onChange={e=>patch({upload_date:e.target.value||undefined})}/></label>
          </div>
          {isOT(raw)&&<label className="block"><input type="checkbox" checked={!!raw.enable_video_ai} onChange={e=>patch({enable_video_ai:e.target.checked||undefined})}/> Enable generative video for this episode</label>}
          {editor===null?<button className={btn} onClick={()=>setEditor(JSON.stringify(raw,null,2))}>Edit all fields</button>:<>
            <textarea className={input+" min-h-72 font-mono text-xs"} aria-label="Structured story JSON" value={editor} onChange={e=>setEditor(e.target.value)}/>
            <button className={btn} onClick={()=>run(async()=>{const {doc}=normalize(JSON.parse(editor));doc.assets=assign(doc);setWork({...work,doc,choices:{}});setEditor(null)})}>Apply edits</button>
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
        {raw.characters.map(c=>{
          const k=c.character_id,v=library(rows,raw.project_id).get(k),ch=choices[k]||{};
          return <Panel key={k} title={k+(v?" · Existing character":" · New character")} open={!!v}>
            {v&&<><select aria-label={"Design action "+k} className={input} value={ch.action||""} onChange={e=>choice(k,{action:e.target.value})}>
              <option value="">Match by ID</option><option value="reuse">Use existing character</option><option value="update">Update existing character</option><option value="version">Create new version</option><option value="separate">Create separate character</option>
            </select>
            {ch.action==="separate"?<input className={input} placeholder="New character ID" value={ch.id||""} onChange={e=>choice(k,{id:e.target.value})}/>:<select aria-label={"Version "+k} className={input} value={ch.version||c.version||v[0].character.version} onChange={e=>choice(k,{version:+e.target.value,action:ch.action||"reuse"})}>{v.map(({character:x})=><option key={x.version} value={x.version}>v{x.version} · {x.locked?"Locked":x.approved?"Approved":"Draft"}</option>)}</select>}</>}
            {(!v||["update","version","separate"].includes(ch.action))&&<label className="block"><input type="checkbox" checked={!!ch.lock} onChange={e=>choice(k,{lock:e.target.checked})}/> Approve and lock design</label>}
          </Panel>;
        })}
        <Panel title={"Edit mapping · "+raw.assets.length+" files"} open={!!preview.missing?.length}>
          {raw.assets.map((a,i)=><div key={a.path} className="space-y-2 border-t border-slate-500/20 pt-3">
            <strong>{a.path}</strong>
            <div className="grid gap-2 sm:grid-cols-2">
              <select className={input} aria-label={"Target "+a.path} value={a.target||""} onChange={e=>updateAsset(i,{target:e.target.value,character_id:undefined,shot_id:undefined,scene_id:undefined,environment_id:undefined})}>
                <option value="">Episode</option>{targets.map(k=><option key={k}>{k}</option>)}</select>
              <select className={input} aria-label={"Category "+a.path} value={a.category} onChange={e=>updateAsset(i,{category:e.target.value})}>{categories.map(k=><option key={k}>{k}</option>)}</select>
            </div>
            <label className="block text-sm">{preview.missing?.includes(a.path)?"Missing · Attach file":"Replace file"}<input className="block w-full py-2" type="file" onChange={e=>{if(e.target.files.length)add([...e.target.files],i);e.target.value=""}}/></label>
          </div>)}
          <label className="block font-semibold">Add references<input className="block w-full py-2 text-sm" type="file" multiple onChange={e=>{add([...e.target.files]);e.target.value=""}}/></label>
        </Panel>
        {preview.prior&&<Panel title={"Changes since v"+preview.prior.revision+" · "+(preview.differences.join(", ")||"No changes")} open>
          {preview.differences.map(k=><Panel key={k} title={k}><Json value={{before:preview.prior.doc[k],after:doc[k]}}/></Panel>)}
          <label><input type="checkbox" checked={work.reset} onChange={e=>setWork({...work,reset:e.target.checked})}/> Reset existing production progress and replace editor data</label>
        </Panel>}
        {doc&&<Card className="p-4 sm:p-5 space-y-2">
          <strong>{preview.tasks.length} planned tasks · {preview.missing.length} missing · {preview.duplicates.length} duplicate files</strong>
          {preview.warnings.map((v,i)=><p key={i} className={muted}>{v}</p>)}
          {preview.duplicates.length>0&&<p>Reusing file data for {preview.duplicates.join(", ")}</p>}
          {preview.issues.map(v=><p key={v} role="alert" className="font-semibold text-red-600">{v}</p>)}
        </Card>}
        <div className={row}>
          <button className={primary} disabled={!!preview.error||!!preview.issues?.length||editor!==null} onClick={confirm}>{retry?"Retry failed uploads":"Confirm Import"}</button>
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
        <Panel title="View import report"><p>{doc.project_id} · revision {record.revision} · {doc.mode}</p>
          <p>All {doc.assets.length} files linked. {doc.assets.length-new Set(doc.assets.map(a=>a.sha256)).size} repeated in this episode.</p>
          <Json value={doc.characters.map(c=>({id:c.character_id,version:c.version,locked:c.locked}))}/>
        </Panel>
      </>}
      {doc&&<>
        <Panel title={work?"Episode characters":"Character library · "+doc.project_id} open>
          <div className={grid}>{(work?doc.characters.map(c=>[c.character_id,[{character:c,assets:doc.assets.filter(a=>a.target===c.character_id)}]]):[...catalog]).map(([id,versions])=><div className="min-w-0 space-y-2" key={id}>
            <Thumb asset={versions[0].assets.find(a=>a.type?.startsWith("image/"))} get={get} show={show}/>
            <strong>{text(versions[0].character.name)||id}</strong>
            {versions.map(({character:c,assets})=><details key={c.version}><summary className="cursor-pointer py-2">v{c.version} {c.locked?"· Locked":""}</summary><Fields data={c}/>{assets.map(a=><button className="block py-2 text-left underline" key={a.path} onClick={()=>show(a)}>{a.category}</button>)}</details>)}
          </div>)}</div>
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
