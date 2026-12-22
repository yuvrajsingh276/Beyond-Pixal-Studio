import {project} from "./project.mjs";
import {check} from "./core.mjs";
import {digest} from "./archive.mjs";
import {readBlueprints,writeBlueprints} from "@/lib/blueprintStorage";

function transaction(work){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("bps-packages",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("data");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("data","readwrite");
      let result;
      tx.oncomplete=()=>{db.close();resolve(result)};
      tx.onabort=()=>{db.close();reject(Error("Local save conflict or insufficient storage. Refresh and retry."))};
      work(tx.objectStore("data"),v=>{result=v});
    };
  });
}
function get(k){return transaction((s,done)=>{const r=s.get(k);r.onsuccess=()=>done(r.result)})}
export function draft(owner,value){
  if(value===undefined)return get("draft:"+owner);
  return transaction(s=>value?s.put(value,"draft:"+owner):s.delete("draft:"+owner));
}
async function api(owner,body,params={}){
  const url="/api/packages?"+new URLSearchParams({owner,...params});
  const res=await fetch(url,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
  const json=await res.json();check(res.ok,json.error||"Please retry.");return json;
}
export async function load(owner){
  const result=await api(owner);
  if(result.local)result.rows=await get("rows:"+owner)||[];
  while(result.more){
    const page=await api(owner,null,{offset:result.rows.length});
    result.rows.push(...page.rows);
    result.more=page.more;
  }
  return result;
}
export async function bytes(owner,local,p,a){
  if(local)return get([owner,p,a.sha256]);
  const {url}=await api(owner,null,{project:p,hash:a.sha256});
  const res=await fetch(url);check(res.ok,"Download failed");
  const b=new Uint8Array(await res.arrayBuffer());check(await digest(b)===a.sha256,"Download incomplete");return b;
}
export async function save(owner,local,preview,input,choices,blobs,reset,progress){
  const {doc,prior,revision}=preview,p=doc.project_id;
  if(local){
    const key="beyond_pixels_studio_v3",state=JSON.parse(localStorage.getItem(key)||"{}"),bps=readBlueprints();
    const os=state.stories?.find(s=>s.id===prior?.story_key),ob=bps.find(b=>b.id===prior?.bp_key);
    check(!prior||(os&&ob),"Original editor entry missing. Choose a new story ID.");
    const {story,bp}=project(doc,owner,os,ob,reset);
    state.stories=[story,...(state.stories||[]).filter(s=>s.id!==story.id)];
    const output=JSON.stringify(state);
    await transaction(s=>{
      const r=s.get("rows:"+owner);
      r.onsuccess=()=>{
        const rows=r.result||[];
        if((rows.find(v=>v.doc.project_id===p)?.revision||0)+1!==revision){s.transaction.abort();return}
        for(const a of doc.assets)if(blobs.has(a.sha256))s.put(blobs.get(a.sha256),[owner,p,a.sha256]);
        s.put([{doc,revision,story_key:story.id,bp_key:bp.id},...rows],"rows:"+owner);
        try{
          localStorage.setItem(key,output);
          writeBlueprints([bp,...bps.filter(b=>b.id!==bp.id)]);
        }catch{s.transaction.abort()}
      };
    });
    return;
  }
  const body={input,revision,choices,reset};
  const {uploads,batch}=await api(owner,{...body,action:"stage"});
  try{
    for(const [i,u] of uploads.entries()){
      progress("Uploading "+(i+1)+" of "+uploads.length);
      const b=blobs.get(u.sha256);check(b,"Reattach missing file");
      const res=await fetch(u.url,{method:"PUT",headers:{"Content-Type":"application/octet-stream","x-upsert":"false"},body:b});
      check(res.ok,"Upload failed. Please retry.");
    }
  }catch(e){await api(owner,{action:"cancel",input:{project_id:p},batch}).catch(()=>{});throw e}
  progress("Verifying files and saving…");
  await api(owner,{...body,batch,action:"commit"});
}
