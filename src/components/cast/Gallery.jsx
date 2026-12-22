"use client";
import {createContext,useContext,useCallback,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {Download,ImagePlus,Star,Users,Check,Plus,X} from "lucide-react";
import {useStudio} from "@/context/StudioContext";
import {Modal,Card,inputClass as input,primaryBtnClass as primary,secondaryBtnClass as btn} from "@/components/ui/StudioUI";
import {gallery,manage,saveDesign,bytes} from "@/lib/packages/client.mjs";
import {accept,reference} from "@/lib/packages/images.mjs";
import {groupDesigns,resolveDesign,cover,usage} from "@/lib/packages/gallery.mjs";
import {Viewer,download} from "@/app/import-story/Viewer";

const Context=createContext(null);
const row="flex flex-wrap items-center gap-2",grid="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4",muted="text-sm text-[var(--text-muted)]";
export function CastProvider({owner,children}){
  const [data,setData]=useState(null),[error,setError]=useState(""),[viewer,setViewer]=useState(null);
  useEffect(()=>{
    let dead=false,sequence=0;
    const refresh=()=>{
      const tick=++sequence;
      gallery(owner).then(v=>{if(!dead&&sequence===tick){setData(v);setError("")}}).catch(e=>{if(!dead)setError(e.message)});
    };
    refresh();
    window.addEventListener("cast-changed",refresh);window.addEventListener("focus",refresh);
    return ()=>{dead=true;window.removeEventListener("cast-changed",refresh);window.removeEventListener("focus",refresh)};
  },[owner]);
  const catalog=useMemo(()=>groupDesigns(data?.designs||[]),[data]);
  const local=data?.local;
  const get=useCallback(a=>bytes(owner,local,"CastLibrary",a),[owner,local]);
  function open(a,b){
    if(!b)return;
    setViewer({a,b,url:URL.createObjectURL(new Blob([b],{type:a.type}))});
  }
  return <Context.Provider value={{data,catalog,get,open,error}}>
    {children}
    {viewer&&<Viewer file={viewer} onClose={()=>{URL.revokeObjectURL(viewer.url);setViewer(null)}}/>}
  </Context.Provider>;
}
function Picture({asset,name,blobs,onPick,compact=false}){
  const {get,open}=useContext(Context);
  const [value,setValue]=useState(null);
  useEffect(()=>{
    if(!asset)return;
    let url,dead=false;
    Promise.resolve(blobs?.get(asset.sha256)||get(asset)).then(b=>{
      if(dead||!b)return;
      url=URL.createObjectURL(new Blob([b],{type:"image/webp"}));
      setValue({url,b,hash:asset.sha256});
    }).catch(()=>{if(!dead)setValue({failed:true})});
    return ()=>{dead=true;if(url)URL.revokeObjectURL(url)};
  },[get,asset,blobs]);
  const loaded=value?.hash&&value.hash===asset?.sha256;
  return <div className="relative">
    <button type="button" aria-label={(onPick?"Select ":"Zoom ")+name} onClick={()=>onPick?onPick():loaded&&open(asset,value.b)}
      className={"grid w-full place-items-center rounded-xl bg-slate-500/10 bg-contain bg-center bg-no-repeat text-[var(--text-muted)] "+(compact?"aspect-square":"aspect-[5/4]")}
      style={loaded?{backgroundImage:"url("+value.url+")"}:undefined}>
      {!loaded&&(value?.failed?"Retry later":<Users size={compact?20:32}/>)}
    </button>
    {loaded&&!onPick&&<button type="button" aria-label={"Download "+name} className="absolute bottom-1 right-1 grid size-9 place-items-center rounded-full bg-black/65 text-white" onClick={()=>download(asset.path,value.b,"image/webp")}><Download size={16}/></button>}
  </div>;
}
function Edit({item,close,saved}){
  const {data,catalog}=useContext(Context),{isAdmin}=useStudio();
  const [name,setName]=useState(item?.character.name||""),[assets,setAssets]=useState(item?.assets||[]),[blobs,setBlobs]=useState(new Map()),[main,setMain]=useState(cover(item)?.sha256),[action,setAction]=useState(""),[busy,setBusy]=useState(""),[error,setError]=useState("");
  const [id]=useState(()=>item?.character.character_id||crypto.randomUUID());
  const used=usage(data.stories,id);
  async function run(fn){
    setError("");setBusy("Saving…");
    try{await fn()}catch(e){setError(e.message)}finally{setBusy("")}
  }
  function add(files){
    run(async()=>{
      const fresh=new Map(blobs),list=[...assets];
      for(const [i,f] of files.entries()){
        setBusy("Compressing "+(i+1)+" of "+files.length);
        const a=await reference(f,fresh,id);
        if(!list.some(v=>v.sha256===a.sha256))list.push(a);
      }
      setBlobs(fresh);setAssets(list);setMain(main||list[0]?.sha256);
    });
  }
  function save(){
    run(async()=>{
      if([...catalog.values()].some(([v])=>v.character.character_id!==id&&v.character.name.trim().toLowerCase()===name.trim().toLowerCase()))throw Error("That name is already in this channel. Select the existing character.");
      const c=await saveDesign(data,{character_id:id,name:name.trim(),cover:main},assets,blobs,action,setBusy);
      saved?.(c);close();
    });
  }
  function change(op){
    if(op==="delete"&&!window.confirm("Permanently delete "+name+" from this library? Stored images will remain in Storage."))return;
    run(async()=>{await manage(data,item.character,op);close()});
  }
  return <Modal open onClose={close} title={item?"Character details":"Add character"}>
    <fieldset disabled={!!busy} className="min-w-0 space-y-4">
      <label className="block font-semibold">Character name<input disabled={item?.archived} maxLength={120} className={input} value={name} onChange={e=>setName(e.target.value)} placeholder="Name"/></label>
      <div className={grid}>{assets.map((a,i)=><div key={a.sha256} className="min-w-0">
        <Picture asset={a} name={name+" "+(i+1)} blobs={blobs}/>
        {!item?.archived&&<div className={row}>
          <button type="button" className="flex min-h-11 items-center gap-1 text-xs" aria-pressed={main===a.sha256} onClick={()=>setMain(a.sha256)}><Star size={16} fill={main===a.sha256?"currentColor":"none"}/>{main===a.sha256?"Cover":"Set cover"}</button>
          <button type="button" className="min-h-10 px-1" aria-label={"Remove image "+(i+1)} onClick={()=>{const rest=assets.filter(x=>x!==a);setAssets(rest);if(main===a.sha256)setMain(rest[0]?.sha256)}}><X size={16}/></button>
        </div>}
      </div>)}</div>
      {!item?.archived&&<>
        <label className={btn+" relative cursor-pointer overflow-hidden"}><ImagePlus size={17}/> Add reference images<input type="file" aria-label="Add reference images" className="absolute inset-0 w-full opacity-0" multiple accept={accept} onChange={e=>{add([...e.target.files]);e.target.value=""}}/></label>
        <p className={muted}>JPG, PNG or WebP · Saved as WebP below 1 MB each. You can add images later.</p>
        {item&&<label className="block">Which stories should use the update?
          <select className={input} value={action} onChange={e=>setAction(e.target.value)}>
            <option value="">Choose before saving</option>
            <option value="version">New selections only · keep previous stories</option>
            {!item.character.locked&&!item.character.approved&&<option value="update">All stories using this character</option>}
          </select>
        </label>}
        <button type="button" className={primary} disabled={!name.trim()||!!item&&!action} onClick={save}>Save character</button>
      </>}
      {busy&&<p role="status">{busy}</p>}{error&&<p role="alert" className="text-red-600">{error}</p>}
      {item&&<div className="space-y-2 border-t border-slate-500/20 pt-3">
        <strong>Used in {used.length} {used.length===1?"story":"stories"}</strong>
        {used.map(b=><Link key={b.id} className="block py-1 text-blue-600 underline" href={"/stories?blueprint="+encodeURIComponent(b.id)}>{b.title||"Untitled story"}</Link>)}
        {isAdmin&&<div className={row}>
          <button type="button" className={btn} onClick={()=>change(item.archived?"restore":"archive")}>{item.archived?"Restore":"Archive"}</button>
          <button type="button" className={btn+" disabled:opacity-50"} disabled={!!used.length} onClick={()=>change("delete")}>Delete permanently</button>
        </div>}
        {!!used.length&&<p className={muted}>Remove from each story before deleting. Archiving keeps existing references.</p>}
      </div>}
    </fieldset>
  </Modal>;
}
function Grid({pick,selected=[],story=false}){
  const {data,catalog,error}=useContext(Context);
  const [query,setQuery]=useState(""),[editing,setEditing]=useState(null),[archive,setArchive]=useState(false);
  if(!data)return <p role="status">{error||"Loading characters…"}</p>;
  const list=[...catalog.values()].map(v=>v[0]).filter(v=>!!v.archived===archive&&v.character.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>a.character.name.localeCompare(b.character.name));
  return <div className="space-y-4">
    <div className={row}>
      <input type="search" className={input+" min-w-0 flex-1 basis-48"} aria-label="Search characters" placeholder="Search characters" value={query} onChange={e=>setQuery(e.target.value)}/>
      {!story&&<button className={btn} onClick={()=>setArchive(!archive)}>{archive?"Active characters":"Archived"}</button>}
      {!archive&&<button type="button" className={primary} onClick={()=>setEditing({})}><Plus size={17}/>Add character</button>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {!list.length&&<Card className="p-6 text-center"><Users className="mx-auto mb-3"/><strong>{query?"No matching characters":archive?"No archived characters":"Your cast starts here"}</strong><p className={muted}>{!query&&!archive?"Add a name now and attach reference images when ready.":""}</p></Card>}
    <div className={grid}>{list.map(v=>{
      const {name,character_id:id}=v.character,n=usage(data.stories,id).length,chosen=selected.includes(id);
      const choose=()=>story?pick(v.character):setEditing({item:v});
      return <div key={id} className={"relative min-w-0 space-y-2 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2 "+(chosen?"ring-2 ring-blue-500":"")}>
        <Picture asset={cover(v)} name={name} onPick={story?choose:undefined}/>
        {chosen&&<Check className="pointer-events-none absolute right-3 top-1 rounded-full bg-blue-600 p-1 text-white"/>}
        <button type="button" onClick={choose} className="w-full px-1 pb-1 text-left"><strong className="block break-words">{name}</strong>
        {!story&&<span className={muted}>{v.assets.length} {v.assets.length===1?"image":"images"} · {n} {n===1?"story":"stories"}</span>}</button>
      </div>;
    })}</div>
    {editing&&<Edit item={editing.item} close={()=>setEditing(null)} saved={story?pick:undefined}/>}
  </div>;
}
export function LibraryGrid(){return <Grid/>}
export function CastField({cast,change,disabled,scene=false}){
  const {data,catalog,error}=useContext(Context);
  const [editing,setEditing]=useState(null),[selection,setSelection]=useState(null);
  function pick(c){
    const id=c.character_id;
    setSelection(prev=>prev.some(v=>v.id===id)?prev.filter(v=>v.id!==id):[...prev,{id,version:c.version}]);
  }
  return <div className="space-y-2">
    <div className={row}><strong className="text-sm">{scene?"Scene characters":"Characters"}</strong>
      {!disabled&&<button type="button" className={btn} disabled={!data} onClick={()=>setSelection(cast)}><Users size={16}/> Select characters</button>}</div>
    {error&&<p className={muted}>{error}</p>}
    <div className={row}>{cast.map(c=>{
      const v=resolveDesign(catalog.get(c.id),c.version);
      if(!v)return null;
      return <div key={c.id} className="w-24 text-center">
        <Picture compact asset={cover(v)} name={v.character.name}/>
        <button type="button" disabled={disabled} className="w-full break-words py-2 text-xs font-semibold" onClick={()=>setEditing(catalog.get(c.id)[0])}>{v.character.name}</button>
      </div>;
    })}</div>
    {selection&&<Modal open title={scene?"Scene characters":"Story characters"} onClose={()=>setSelection(null)}>
      <Grid story pick={pick} selected={selection.map(c=>c.id)}/>
      <div className="sticky bottom-0 mt-4 flex flex-wrap gap-2 bg-[var(--bg-card)] py-2"><button type="button" className={primary} onClick={()=>{change(selection);setSelection(null)}}>Apply selection ({selection.length})</button>
      <button type="button" className={btn} onClick={()=>setSelection([])}>Clear selection</button></div>
    </Modal>}
    {editing&&<Edit item={editing} close={()=>setEditing(null)} saved={c=>change(cast.map(v=>v.id===c.character_id?{id:v.id,version:c.version}:v))}/>}
  </div>;
}
