import {usage,asStory,defaultQuota} from "./gallery.mjs";
import {prepare} from "./versions.mjs";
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
  result.designs=(await gallery(owner)).designs;
  return result;
}
export async function bytes(owner,local,p,a){
  if(local)return await get([owner,"@channel",a.sha256])||get([owner,p,a.sha256]);
  const {url}=await api(owner,null,{project:p,hash:a.sha256});
  const res=await fetch(url);check(res.ok,"Download failed");
  const b=new Uint8Array(await res.arrayBuffer());check(await digest(b)===a.sha256,"Download incomplete");return b;
}
export async function gallery(owner,management=false){
  const result=await api(owner,null,management?{storage:1}:{gallery:1});
  if(!result.local)return result;
  const designs=await get("gallery:"+owner)||[];
  const stories=readBlueprints().filter(b=>b.createdBy===owner);
  return {owner,designs,stories,local:true,files:await get("files:"+owner)||[],quota:defaultQuota};
}
export async function manage(data,character,action){
  const {owner,local}=data,id=character.character_id;
  if(!local)await api(owner,{input:character,action,revision:character.version});
  else{
    if(action==="delete")check(!usage(readBlueprints().filter(b=>b.createdBy===owner),id).length,"This character is still in use.");
    await transaction(store=>{
      const req=store.get("gallery:"+owner);
      req.onsuccess=()=>{
        const records=req.result||[];
        if(records.some(v=>v.design.character_id===id&&v.design.version>character.version)){store.transaction.abort();return}
        store.put(records.flatMap(v=>v.design.character_id!==id?[v]:action==="delete"?[]:[{...v,archived:action==="archive"}]),"gallery:"+owner);
      };
    });
  }
  window.dispatchEvent(new Event("cast-changed"));
}
export async function saveDesign(data,character,assets,blobs,action,progress){
  const id=character.character_id,choices={[id]:{action}};
  const input=asStory(character,assets);
  const preview=prepare(input,[],choices,[...blobs.keys()],data.owner,data.designs,true);
  check(!preview.issues.length,preview.issues.join(" "));
  await save(data.owner,data.local,preview,input,choices,blobs,false,progress,true);
  window.dispatchEvent(new Event("cast-changed"));
  return preview.doc.characters[0];
}
export async function save(owner,local,preview,input,choices,blobs,reset,progress,standalone=false){
  const {doc,prior,revision}=preview,p=doc.project_id;
  if(local){
    const key="beyond_pixels_studio_v3",state=JSON.parse(localStorage.getItem(key)||"{}"),bps=readBlueprints();
    const os=state.stories?.find(s=>s.id===prior?.story_key),ob=bps.find(b=>b.id===prior?.bp_key);
    check(!prior||(os&&ob),"Original editor entry missing. Choose a new story ID.");
    const {story,bp}=standalone?{story:{},bp:{}}:project(doc,owner,os,ob,reset);
    state.stories=[story,...(state.stories||[]).filter(s=>s.id!==story.id)];
    const output=JSON.stringify(state);
    await transaction(s=>{
      const g=s.get("gallery:"+owner),f=s.get("files:"+owner),other=s.get("files:"+(owner==="Advit"?"Shuvashish":"Advit"));
      const r=s.get("rows:"+owner);
      r.onsuccess=()=>{
        const rows=r.result||[];
        const designs=g.result||[],files=f.result||[];
        for(const c of doc.characters){
          const old=designs.filter(v=>v.design.character_id===c.character_id);
          const existing=old.find(v=>v.design.version===c.version);
          if(old.some(v=>v.archived)||standalone&&existing){s.transaction.abort();return}
          if(!existing)designs.push({design:c,refs:doc.assets.filter(a=>a.target===c.character_id),archived:false});
        }
        for(const a of doc.assets)if(blobs.has(a.sha256)&&!files.some(v=>v.sha256===a.sha256)){
          files.push({sha256:a.sha256,size:a.size});s.put(blobs.get(a.sha256),[owner,"@channel",a.sha256]);
        }
        if([...files,...other.result||[]].reduce((n,a)=>n+a.size,0)>defaultQuota){s.transaction.abort();return}
        s.put(designs,"gallery:"+owner);s.put(files,"files:"+owner);
        if(standalone)return;
        if((rows.find(v=>v.doc.project_id===p)?.revision||0)+1!==revision){s.transaction.abort();return}

        s.put([{doc,revision,story_key:story.id,bp_key:bp.id},...rows],"rows:"+owner);
        try{
          localStorage.setItem(key,output);
          writeBlueprints([bp,...bps.filter(b=>b.id!==bp.id)]);
        }catch{s.transaction.abort()}
      };
    });
    return;
  }
  const body={input,revision,choices,reset,standalone};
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
export async function meter(){
  const data=await api("Advit",null,{storage:"meter"});
  if(!data.local)return data;
  const channels=await Promise.all(["Shuvashish","Advit"].map(owner=>get("files:"+owner)));
  return {used:channels.flat().reduce((n,a)=>n+(a?.size||0),0),quota:defaultQuota};
}
