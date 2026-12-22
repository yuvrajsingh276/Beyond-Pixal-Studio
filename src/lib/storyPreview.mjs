import {inflateSync} from "fflate";
function check(ok,message){if(!ok)throw Error(message)}
const MB=1024*1024;
export const maxFile=24*MB,maxTotal=64*MB;
export const types={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp"};
export const ext=p=>p.split(".").pop().toLowerCase();
export const decode=bytes=>new TextDecoder("utf-8",{fatal:true}).decode(bytes);
export function clean(path){
  check(typeof path==="string"&&path.length<=240&&!/[\\:%?#<>|"*\x00-\x1f\x7f]/.test(path)&&path.split("/").every(x=>x&&x!=="."&&x!==".."&&x===x.trim()&&!x.endsWith(".")),"Invalid file path: "+path);
  return path;
}
export function signature(path,b){
  const e=ext(clean(path)), h=String.fromCharCode(...b.slice(0,20));
  check(Object.hasOwn(types,e)&&b.length>0&&b.length<=maxFile,"Unsupported or oversized file: "+path);
  const tests={
    png:()=>h.startsWith("\x89PNG\r\n\x1a\n")&&h.slice(12,16)==="IHDR",
    jpg:()=>h.startsWith("\xff\xd8\xff"),jpeg:()=>h.startsWith("\xff\xd8\xff"),
    webp:()=>h.startsWith("RIFF")&&h.slice(8,12)==="WEBP",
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
export const accept="image/jpeg,image/png,image/webp";
export const imageLimit=1000000;
export async function compress(name,bytes){
  const type=signature(name,bytes);
  check(type.startsWith("image/"),"Select a JPG, PNG or WebP image");
  const bitmap=await createImageBitmap(new Blob([bytes],{type}));
  try{
    check(bitmap.width*bitmap.height<=50000000,"Choose a smaller image (50 megapixels maximum)");
    let scale=Math.min(1,3072/Math.max(bitmap.width,bitmap.height));
    if(type==="image/webp"&&bytes.length<imageLimit&&scale===1)return bytes;
    const canvas=document.createElement("canvas");
    for(let i=0;i<10;i++){
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext("2d");
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",i===0?.9:.82));
      check(blob?.type==="image/webp","This browser cannot encode WebP. Try Chrome.");
      if(blob.size<imageLimit)return new Uint8Array(await blob.arrayBuffer());
      scale*=.8;
    }
    throw Error("Could not compress this image below 1 MB.");
  }finally{bitmap.close()}
}

export async function openStory(file) {
  const zipped = ext(file.name)==="zip";
  check(zipped || /\.(md|markdown|txt)$/i.test(file.name),"Choose Markdown, text or a ZIP.");
  check(file.size <= (zipped ? maxTotal : 900000),"Choose a ZIP up to 64 MB or text under 900 KB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entries = zipped ? unpack(bytes) : new Map([[file.name,bytes]]);
  const stories = [...entries.keys()].filter(name=>/\.(md|markdown|txt)$/i.test(name));
  const main = stories.filter(name=>/(^|\/)story\.md$/i.test(name));
  check(main.length===1 || stories.length===1,"Include one Markdown file or name the main file story.md.");
  const source = entries.get(main[0] || stories[0]);
  check(source.length<=900000,"Story text exceeds 900 KB.");
  const markdown = decode(source).trim();
  check(markdown,"The story file is empty.");
  const pictures = [];
  for(const [path,data] of entries){
    if(data===source)continue;
    if(Object.hasOwn(types,ext(path)))pictures.push({path,data});
    else check(/\.(md|markdown|txt|json)$/i.test(path),"Remove unsupported file "+path);
  }
  return {markdown,pictures};
}
export function missingFields(md,story,paths) {
  const gaps = [];
  const scenes = story.parts.flatMap(p=>p.scenes);
  if(!story.title?.trim() || /^untitled\b/i.test(story.title))gaps.push("Story title");
  if(!story.fullConcept?.trim() && !story.shortDescription?.trim())gaps.push("Concept");
  if(!scenes.some(s=>s.exactNarration?.trim()) &&
    (!story.script.fullNarration?.trim() || story.script.fullNarration.trim()===md.trim() && !/^#{1,6}\s+(full narration|script)\s*\n[^#\s]/im.test(md))) gaps.push("Script");
  if(!scenes.some(s=>s.visualDescription?.trim()||s.exactNarration?.trim()||s.title && !/^Scene \d+$/i.test(s.title)))gaps.push("Scenes");
  if(!story.publishing.videoTitle?.trim() && !story.publishing.description?.trim())gaps.push("YouTube details");
  for(const [,link] of md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)){
    let name=link.split("/").pop();
    try {name=decodeURIComponent(name)} catch {}
    if(!paths.some(p=>p.split("/").pop()===name))gaps.push("Image · "+name);
  }
  return [...new Set(gaps)];
}
