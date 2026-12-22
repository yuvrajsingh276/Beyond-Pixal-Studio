import {check} from "./core.mjs";
import {signature,attach,ext,maxFile} from "./archive.mjs";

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
export async function reference(file,blobs,id){
  check(file.size<=maxFile,"Choose an image under 24 MB before compression.");
  const data=await compress(file.name,new Uint8Array(await file.arrayBuffer()));
  const asset={target:id,path:"reference.webp"};
  await attach(asset,data,blobs);
  asset.path="Characters/"+id+"/"+asset.sha256+".webp";
  return asset;
}
export async function optimize({doc,blobs}){
  const converted=new Map(),paths=new Map();
  for(const a of doc.assets){
    const b=blobs.get(a.sha256);
    if(!b)continue;
    const previous=a.path;
    const output=await compress(previous,b);
    if(ext(previous)!=="webp"){
      a.path=previous.replace(/\.[^.]+$/,".webp");
      if(doc.assets.some(v=>v!==a&&v.path===a.path))a.path=previous+".webp";
      paths.set(previous,a.path);
    }
    await attach(a,output,converted);
  }
  function fix(value){
    if(typeof value==="string"){
      if(paths.has(value))return paths.get(value);
      return value.replace(/(!\[[^\]]*\]\()([^)]+)\)/g,(_,pre,path)=>pre+(paths.get(path)||path)+")");
    }
    if(value&&typeof value==="object")for(const k of Object.keys(value))value[k]=fix(value[k]);
    return value;
  }
  for(const key of Object.keys(doc))if(key!=="assets")doc[key]=fix(doc[key]);
  return {doc,blobs:converted};
}
