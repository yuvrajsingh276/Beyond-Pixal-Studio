import {inflateSync,zipSync,strToU8} from "fflate";
import {check,safe,parseStory,markdown,categories,idPattern} from "./core.mjs";

const MB=1024*1024;
export const maxFile=24*MB,maxTotal=64*MB;
export const types={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",pdf:"application/pdf",glb:"model/gltf-binary",gltf:"model/gltf+json",blend:"application/octet-stream",fbx:"application/octet-stream",obj:"text/plain",bin:"application/octet-stream",mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",m4a:"audio/mp4",md:"text/markdown",txt:"text/plain",json:"application/json"};
export const ext=p=>p.split(".").pop().toLowerCase();
export const decode=bytes=>new TextDecoder("utf-8",{fatal:true}).decode(bytes);
export function clean(path){
  check(typeof path==="string"&&path.length<=240&&!/[\\:%?#<>|"*\x00-\x1f\x7f]/.test(path)&&path.split("/").every(x=>x&&x!=="."&&x!==".."&&x===x.trim()&&!x.endsWith(".")),"Invalid file path: "+path);
  return path;
}
export async function digest(bytes){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
}
export function signature(path,b){
  const e=ext(clean(path)), h=String.fromCharCode(...b.slice(0,20)),view=new DataView(b.buffer,b.byteOffset,b.length);
  check(Object.hasOwn(types,e)&&b.length>0&&b.length<=maxFile,"Unsupported or oversized file: "+path);
  const tests={
    png:()=>h.startsWith("\x89PNG\r\n\x1a\n")&&h.slice(12,16)==="IHDR",
    jpg:()=>h.startsWith("\xff\xd8\xff"),jpeg:()=>h.startsWith("\xff\xd8\xff"),
    webp:()=>h.startsWith("RIFF")&&h.slice(8,12)==="WEBP",
    pdf:()=>h.startsWith("%PDF-"),blend:()=>/^BLENDER[-_]/.test(h),
    fbx:()=>h.startsWith("Kaydara FBX Binary")||/^;.*FBX/i.test(h),
    obj:()=>/^\s*v\s+[-+.\d]/m.test(decode(b)),
    glb:()=>h.startsWith("glTF")&&view.getUint32(4,true)===2&&view.getUint32(8,true)===b.length&&h.slice(16,20)==="JSON",
    gltf:()=>safe(JSON.parse(decode(b))).asset?.version==="2.0",
    wav:()=>h.startsWith("RIFF")&&h.slice(8,12)==="WAVE",ogg:()=>h.startsWith("OggS"),
    mp3:()=>h.startsWith("ID3")||(b[0]===255&&(b[1]&224)===224),m4a:()=>h.slice(4,8)==="ftyp",
    json:()=>{safe(JSON.parse(decode(b)));return true},txt:()=>!decode(b).includes("\0"),md:()=>!decode(b).includes("\0"),
    bin:()=>true
  };
  check(tests[e](),"File signature mismatch: "+path);return types[e];
}
const crcTable=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i});
function crc(bytes){let c=-1;for(const v of bytes)c=(c>>>8)^crcTable[(c^v)&255];return (c^-1)>>>0}
export function unpack(bytes){
  check(bytes.length<=maxTotal,"ZIP exceeds 64 MB");
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u=n=>v.getUint32(n,true),s=n=>v.getUint16(n,true);
  let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557)&&u(end)!==0x06054b50)end--;
  check(end>=0&&u(end)===0x06054b50&&s(end+4)===0&&s(end+6)===0&&s(end+10)<=256,"Invalid ZIP or more than 256 entries");
  let pos=u(end+16),total=0;
  const entries=new Map(),seen=new Set();
  for(let i=0;i<s(end+10);i++){
    check(u(pos)===0x02014b50&&!(s(pos+8)&1)&&[0,8].includes(s(pos+10))&&(s(pos+40)&0xf000)!==0xa000,"Unsupported ZIP entry");
    const method=s(pos+10),size=u(pos+24),packed=u(pos+20),local=u(pos+42),sum=u(pos+16);
    const name=decode(bytes.subarray(pos+46,pos+46+s(pos+28)));
    pos+=46+s(pos+28)+s(pos+30)+s(pos+32);
    clean(name.replace(/\/$/,""));
    check(u(local)===0x04034b50&&s(local+8)===method&&decode(bytes.subarray(local+30,local+30+s(local+26)))===name,"ZIP entry names differ");
    if(name.endsWith("/"))continue;
    check(!seen.has(name.toLowerCase()),"Duplicate ZIP path "+name);seen.add(name.toLowerCase());
    const start=local+30+s(local+26)+s(local+28);
    total+=size;
    check(start+packed<=u(end+16)&&total<=maxTotal&&size<=maxFile&&size<=Math.max(1,packed)*200,"ZIP size or compression limit exceeded");
    const data=bytes.subarray(start,start+packed);
    const out=method===8?inflateSync(data,{out:new Uint8Array(size+1)}):data;
    check(out.length===size&&crc(out)===sum,"Corrupt ZIP file "+name);
    if(!name.startsWith("__MACOSX/")&&!name.endsWith(".DS_Store"))entries.set(name,out);
  }
  return entries;
}
export function infer(path){
  const [folder,ref]=path.split("/"),name=path.split("/").pop().toLowerCase();
  let category=categories[12],target="";
  if(/^characters$/i.test(folder)&&ref!==name)target=ref;
  if(/^(glb|gltf|fbx|obj|blend)$/.test(ext(path)))category=categories[11];
  else if(/^storyboards$/i.test(folder))category="Storyboard";
  else if(/^environments$/i.test(folder)){category="Environment";target=ref.split(".")[0]}
  else if(/^props$/i.test(folder)){category="Prop";target=ref.split(".")[0]}
  else if(/^audio$/i.test(folder))category="Audio";
  else if(/^documents$/i.test(folder))category="Document";
  else if(name.includes("thumb"))category="Thumbnail";
  else for(const [index,k] of ["main","model_sheet","front","side","back","top","expression","turnaround","material","rig","costume"].entries())if(name.includes(k)){category=categories[index];break}
  return {path,category,target};
}
export function assign(doc){
  const list=new Map(),charIds=new Set(doc.characters.map(c=>c.character_id||c.id));
  function add(a,target=""){
    if(typeof a==="string")a={path:a};
    const path=clean(a.path||a.file);
    const old=list.get(path);
    if(old&&a.sha256&&old.sha256)check(a.sha256===old.sha256,"Duplicate path with different contents: "+path);
    const row={...infer(path),...old,...a};
    row.target=a.target??old?.target??(a.character_id||a.shot_id||a.scene_id||a.environment_id||target||row.target);
    list.set(path,row);
  }
  for(const a of doc.assets||[])add(a);
  function scan(v,target=""){
    if(typeof v==="string"){
      for(const m of v.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)){
        if(/^(https?:|sandbox:|data:)/i.test(m[1])){const base=m[1].split(/[?#]/)[0].split("/").pop();add({path:base&&base.includes(".")?base:"reference.png",external:true},target)}
        else add(decodeURIComponent(m[1].replace(/^\.\//,"")),target);
      }
    }else if(v&&typeof v==="object"){
      const owner=v.shot_id||v.character_id||v.scene_id||v.environment_id||v.prop_id||target;
      for(const [key,val] of Object.entries(v)){
        if(["assets","references","reference_images","storyboard","thumbnail","model_sheet","main_reference","file"].includes(key)){
          for(const item of [val].flat())if(typeof item==="string"&&/\.(png|jpe?g|webp|pdf|glb|gltf|blend|fbx|obj|bin|mp3|wav|ogg)$/i.test(item)&&!item.includes(":"))add(item,owner);
          else if(item?.path)add(item,owner);
        }
        scan(val,owner);
      }
    }
  }
  for(const [key,val] of Object.entries(doc))if(key!=="assets"&&key!=="manifest")scan(val);
  for(const row of list.values()){
    const file=row.path.split("/").pop().split(".")[0];
    if(!row.target)for(const id of charIds)if(file.toLowerCase().startsWith(id.toLowerCase()+"_"))row.target=id;
    if(!row.target)for(const s of doc.scenes)for(const q of s.shots||[])if([q.shot_id,s.scene_id+"_"+q.shot_id].includes(file))row.target=q.shot_id;
  }
  return [...list.values()];
}
export async function readFiles(files,paste=""){
  let entries=new Map(),size=0;
  function put(path,b){clean(path);check(!entries.has(path),"Duplicate file "+path);entries.set(path,b)}
  for(const file of files){
    size+=file.size;check(size<=maxTotal&&files.length<=256,"Choose up to 256 files and 64 MB");
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(ext(file.name)==="zip"){
      check(files.length===1,"Open one ZIP and add missing files during preview.");
      entries=unpack(bytes);
    }else put(file.webkitRelativePath||file.name,bytes);
  }
  const roots=[...entries.keys()].filter(k=>/(^|\/)story\.(md|json)$/i.test(k));
  const root=roots[0]||[...entries.keys()].find(k=>/\.(md|json)$/i.test(k)&&!/(manifest.json|character.md)$/i.test(k));
  check(paste.trim()||root,"Include story.md, story.json or paste a story.");
  check(roots.length<=1,"Use a single story file per ZIP");
  const prefix=root?.slice(0,root.lastIndexOf("/")+1)||"";
  const doc=parseStory(paste.trim()||decode(entries.get(root)));
  if(!paste.trim())entries.delete(root);
  const manifest=entries.get(prefix+"manifest.json");
  if(manifest){doc.manifest=safe(JSON.parse(decode(manifest)));entries.delete(prefix+"manifest.json")}
  const links=doc.manifest?.assets??doc.manifest?.mappings??[];
  doc.assets??=[];doc.characters??=[];doc.scenes??=[];
  for(const a of Array.isArray(links)?links:Object.entries(links).map(([path,v])=>typeof v==="string"?{path,target:v}:{...v,path})){
    if(!doc.assets.some(x=>x.path===a.path))doc.assets.push(a);
  }
  if(doc.manifest){delete doc.manifest.assets;delete doc.manifest.mappings;if(!Object.keys(doc.manifest).length)delete doc.manifest}
  const map=new Map();
  for(const [key,b] of entries){
    const path=key.startsWith(prefix)?key.slice(prefix.length):key;
    const match=path.match(/^Characters\/([^/]+)\/character.md$/i);
    if(match){
      const body=decode(b),data=body.trim().startsWith("---")?parseStory(body):{biography:body};
      check(!data.character_id||data.character_id===match[1],"Character folder ID mismatch");
      const existing=doc.characters.find(c=>(c.character_id||c.id)===match[1]);
      if(!existing)doc.characters.push({...data,character_id:match[1]});
      else for(const [k,v] of Object.entries(data))existing[k]??=v;
    }
    const target=path.match(/^Characters\/([^/]+)\//i)?.[1];
    if(target&&!doc.assets.some(a=>a.path===path&&a.target&&a.target!==target)&&idPattern.test(target)&&!doc.characters.some(c=>(c.character_id||c.id)===target))doc.characters.push({character_id:target,name:target});
    map.set(path,b);
  }
  doc.assets=assign(doc);
  const blobs=new Map();
  for(const [path,b] of map){
    let row=doc.assets.find(x=>x.path===path);
    if(!row){const matches=doc.assets.filter(x=>x.path.endsWith("/"+path));if(matches.length===1)row=matches[0]}
    if(!row){row=infer(path);doc.assets.push(row)}
    await attach(row,b,blobs);
  }
  doc.assets=assign(doc);
  return {doc,blobs};
}
export async function attach(row,b,blobs){
  const type=signature(row.path,b),hash=await digest(b);
  check(!blobs.has(hash)||blobs.get(hash).length===b.length,"Invalid duplicate");
  Object.assign(row,{type,sha256:hash,size:b.length});blobs.set(hash,b);
}
export async function pack(doc,get){
  const items=Object.create(null);
  items["story.md"]=strToU8(markdown(doc));
  items["manifest.json"]=strToU8(JSON.stringify({...doc.manifest,assets:doc.assets},null,2));
  let total=0;
  for(const a of doc.assets){
    const path=clean(a.path);check(!Object.hasOwn(items,path),"Conflicting package path "+path);
    const b=await get(a);check(await digest(b)===a.sha256,"Asset changed: "+path);
    total+=b.length;check(total<=maxTotal,"Export exceeds ZIP limit");items[path]=b;
  }
  return zipSync(items,{level:0});
}
