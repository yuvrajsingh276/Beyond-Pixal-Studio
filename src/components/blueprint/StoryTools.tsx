"use client";

import { Layers, History, Images, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { inputClass, secondaryBtnClass as button } from "@/components/ui/StudioUI";
import type { BlueprintStory } from "@/types/blueprint";
import { newDraft } from "@/lib/studioPreferences";

type Entry = { id:string; name:string; time:string; template:boolean; draft:BlueprintStory };
type Props = {
  draft:BlueprintStory; rows:BlueprintStory[]; owner:string; author:string;
  code:string; cloud:boolean; patch:(changes:Partial<BlueprintStory>)=>void;
  open:(story:BlueprintStory)=>void;
  switchDraft:(id:string)=>void;
};

function copy(entry:Entry, owner:string, code:string):BlueprintStory {
  const source = entry.draft;
  const fresh = newDraft(code,owner,source.format);
  const parts = source.parts.map(part=>{
    const id = crypto.randomUUID();
    return {...part,id,assignedPerson:"",status:"Not Started" as const,
      scenes:part.scenes.map(scene=>({...scene,id:crypto.randomUUID(),partId:id,
        assignedMember:"",dueDate:"",productionStatus:"Not Started" as const}))};
  });
  return {...source,id:fresh.id,code,storyId:undefined,createdBy:owner,
    title:(source.title || entry.name)+(entry.template?" · Copy":" · Restored"),
    createdAt:fresh.createdAt,updatedAt:fresh.updatedAt,parts,
    comments:[],assignments:[],assignedMembers:[],versions:[],changeLog:[],overallStatus:"Idea",
    publishing:{...source.publishing,publishingDate:"",youtubeUrl:"",publishingStatus:"Draft"}};
}

export function StoryTools({switchDraft,draft,rows,owner,author,code,cloud,patch,open}:Props) {
  const key = "bps_story_tools_v1:"+owner;
  const [entries,setEntries] = useState<Entry[]>([]);
  const [name,setName] = useState("");
  const [note,setNote] = useState("");
  const [target,setTarget] = useState("");
  const [message,setMessage] = useState("");
  function read():Entry[] {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if(!Array.isArray(list)) throw new Error();
    return list.filter(item=>item.draft.createdBy===owner);
  }
  function change(edit:(list:Entry[])=>Entry[],status:string) {
    try {
      const next = edit(read());
      localStorage.setItem(key,JSON.stringify(next));
      setEntries(next); setMessage(status); setName("");
    } catch { setMessage("Could not save on this device. Check available browser storage."); }
  }
  function save(template:boolean) {
    const entry = {id:crypto.randomUUID(),time:new Date().toISOString(),name:name.trim()||draft.title||draft.code,template,draft};
    change(list=>[entry,...list],template?"Template saved.":"Version saved.");
  }
  const scenes = draft.parts.flatMap(p=>p.scenes);
  const assets = new Map<string,{name:string;audio:boolean}>();
  for(const item of rows) {
    if(item.createdBy!==owner) continue;
    const p = item.publishing;
    if(p.thumbnailDataUrl) assets.set(p.thumbnailDataUrl,{name:p.thumbnailName||item.title,audio:false});
    for(const part of item.parts) for(const scene of part.scenes) {
      const v = scene.voiceover;
      if(v?.audioDataUrl) assets.set(v.audioDataUrl,{name:v.audioFileName||scene.title,audio:true});
    }
  }
  function reuse(url:string,name:string,audio:boolean) {
    if(audio) {
      const scene = scenes.find(s=>s.id===target);
      if(!scene || (scene.voiceover.audioDataUrl && !confirm("Replace the current audio?"))) return;
      patch({parts:draft.parts.map(p=>({...p,scenes:p.scenes.map(s=>s.id!==target?s:
        {...s,voiceover:{...s.voiceover,audioDataUrl:url,audioFileName:name,audioDuration:""}})}))});
    } else {
      if(draft.publishing.thumbnailDataUrl && !confirm("Replace this thumbnail?")) return;
      patch({publishing:{...draft.publishing,thumbnailName:name,thumbnailDataUrl:url}});
    }
    setMessage("Applied "+name);
  }
  return <details className="story-tools rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-4 text-sm" onToggle={e=>{
    if(e.currentTarget.open) try { setEntries(read()); } catch { setMessage("Cannot read saved versions."); }
  }}>
    <summary className="cursor-pointer text-sm font-semibold"><Layers size={18}/>Story tools <span className="text-xs font-normal text-[var(--text-muted)]">Drafts & resources</span></summary>
    <div className="space-y-0">
      <details>
        <summary className="py-3 font-medium">Drafts</summary>
        <div className="max-h-56 overflow-y-auto">
          {rows.filter(b=>b.createdBy===owner && !b.storyId && b.id!==draft.id).map(b=>
            <button type="button" key={b.id} onClick={()=>switchDraft(b.id)} className="flex min-h-11 w-full items-center justify-between gap-3 border-t border-[var(--border-card)] text-left">
              <span className="truncate">{b.title||"Untitled"}</span><span className="text-xs text-[var(--text-muted)]">{b.code}</span>
            </button>)}
          {!rows.some(b=>b.createdBy===owner&&!b.storyId&&b.id!==draft.id)&&<p>No other drafts in this channel.</p>}
        </div>
        <Link className="inline-flex min-h-11 items-center font-semibold underline" href="/production">View scheduled stories</Link>
      </details>
      <details>
        <summary className="cursor-pointer py-3 font-medium"><History size={18}/>Version history & templates</summary>
        <p className="mb-3">Manual snapshots on this device. Open as a new draft without a schedule, team history or video link.</p>
        <input className={inputClass} aria-label="Snapshot name" placeholder="Name (optional)" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/>
        <div className="flex flex-wrap gap-2 py-2">
          <button className={button} onClick={()=>save(false)}>Save version</button>
          <button className={button} onClick={()=>save(true)}>Save template</button>
        </div>
        {entries.filter(e=>e.template||e.draft.id===draft.id).map(e=>
          <div key={e.id} className="flex flex-wrap items-center gap-2 border-t border-current/15 py-2">
            <span className="min-w-0 flex-auto break-words">{e.name} · {new Date(e.time).toLocaleString()}</span>
            <button className={button} onClick={()=>open(copy(e,owner,code))}>{e.template?"Use template":"Restore as copy"}</button>
            <button className={button} onClick={()=>{if(confirm("Remove this saved copy?")) change(list=>list.filter(x=>x.id!==e.id),"Removed.");}}>Remove</button>
          </div>)}
      </details>
      <details>
        <summary className="cursor-pointer py-3 font-medium"><Images size={18}/>Asset library ({assets.size})</summary>
        <p>Reuse thumbnails and voiceovers from this channel’s drafts.</p>
        {[...assets.values()].some(a=>a.audio) && <select className={inputClass} aria-label="Audio destination" value={target} onChange={e=>setTarget(e.target.value)}>
          <option value="">Choose destination scene</option>
          {scenes.map((s,i)=><option key={s.id} value={s.id}>{i+1} · {s.title}</option>)}
        </select>}
        {[...assets].map(([url,a],i)=><div key={i} className="flex flex-wrap items-center gap-3 py-2">
          <span className="break-all">{a.name}</span>
          {a.audio && <audio className="max-w-full" controls preload="none" src={url}/>}
          <button className={button} disabled={a.audio&&!target} onClick={()=>reuse(url,a.name,a.audio)}>{a.audio?"Use audio":"Use thumbnail"}</button>
        </div>)}
      </details>
      <details>
        <summary className="cursor-pointer py-3 font-medium"><MessageSquare size={18}/>Team comments ({draft.comments?.length||0})</summary>
        <p>{cloud?"Shared with this draft after sync. Reload to see team updates.":"Local only. Connect cloud storage to share comments."}</p>
        {draft.comments?.map(c=><div key={c.id} className="my-3 break-words"><strong>{c.author}</strong> · {new Date(c.createdAt).toLocaleString()}<p className="whitespace-pre-wrap">{c.text}</p></div>)}
        <textarea aria-label="Team comment" className={inputClass} placeholder="Leave feedback for the team" maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/>
        <button className={button} disabled={!note.trim()} onClick={()=>{
          patch({comments:[...(draft.comments||[]),{id:crypto.randomUUID(),author,target:"Story",text:note.trim(),createdAt:new Date().toISOString()}]});
          setNote("");
        }}>Add comment</button>
      </details>
      <p role="status">{message}</p>
    </div>
  </details>;
}
