import sharp from "sharp";
import {defaultQuota} from "@/lib/packages/gallery.mjs";
import {getStudioSessionUser} from "@/lib/studioSession";
import {createSupabaseAdminClient} from "@/lib/supabase/server";
import {prepare} from "@/lib/packages/versions.mjs";
import {project} from "@/lib/packages/project.mjs";
import {check,idPattern} from "@/lib/packages/core.mjs";
import {signature,digest} from "@/lib/packages/archive.mjs";

export const maxDuration=60;
const reply=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
function data(result){
  if(result.error)throw Error("Cloud unavailable. Check the production import migration and retry.");
  return result.data;
}
async function route(req){
  const user=await getStudioSessionUser();
  if(!user)return reply({error:"Sign in again."},401);
  const params=new URL(req.url).searchParams,owner=params.get("owner");
  if(!["Advit","Shuvashish"].includes(owner)||(user!==owner&&user!=="Yuvraj"))return reply({error:"Select an authorized channel."},403);
  const management=params.has("storage");
  if(management&&user!=="Yuvraj")return reply({error:"Admin access required"},403);
  const quota=Number(process.env.BPS_REFERENCE_QUOTA_BYTES)||defaultQuota;
  const db=createSupabaseAdminClient();
  if(!db)return req.method==="GET"?reply({local:true}):reply({error:"Cloud not configured"},503);
  const bucket=db.storage.from("production-files");
  const table=name=>db.from("production_"+name);
  const rows=async p=>{
    const all=[];
    for(;;){
      let q=table("revisions").select("*").eq("owner",owner).order("project").order("revision",{ascending:false});
      if(p)q=q.eq("project",p);
      const page=data(await q.range(all.length,all.length+24));
      all.push(...page);
      if(page.length<25)return all;
    }
  };
  async function pages(query){
    const all=[];
    for(;;){
      const page=data(await query().range(all.length,all.length+99));
      all.push(...page);
      if(page.length<100)return all;
    }
  }
  const designsFor=()=>pages(()=>table("designs").select("design,refs,archived").eq("owner",owner).order("character_id").order("version",{ascending:false}));
  const filesFor=()=>pages(()=>table("assets").select("sha256,size").eq("owner",owner).order("sha256"));
  let cleanup=[];
  try{
    if(req.method==="GET"){
      if(params.get("storage")==="meter"){
        const files=await pages(()=>table("assets").select("size").order("owner").order("sha256"));
        return reply({used:files.reduce((n,a)=>n+a.size,0),quota});
      }
      if(params.has("gallery")||management){
        const [designs,stories,files]=await Promise.all([designsFor(),pages(()=>db.from("story_blueprints").select("id,title,cast:payload->cast").eq("created_by",owner).order("id")),management?filesFor():[]]);
        return reply({designs,stories,files,quota,owner});
      }
      const hash=params.get("hash"),p=params.get("project");
      if(hash){
        check(idPattern.test(p)&&/^[a-f0-9]{64}$/.test(hash),"Invalid asset request");
        const a=data(await table("assets").select("object_path").eq("owner",owner).eq("sha256",hash).single());
        return reply({url:data(await bucket.createSignedUrl(a.object_path,180,{download:true})).signedUrl});
      }
      const offset=Number(params.get("offset")||0);
      check(Number.isSafeInteger(offset)&&offset>=0,"Invalid page");
      const page=data(await table("revisions").select("*").eq("owner",owner).order("created_at",{ascending:false}).order("project").order("revision",{ascending:false}).range(offset,offset+2));
      return reply({rows:page,more:page.length===3});
    }
    check(req.headers.get("content-type")?.startsWith("application/json"),"Use JSON");
    const body=await req.text();check(body.length<1100000,"Package metadata too large");
    const {action,input,choices,revision,reset,batch,standalone=false}=JSON.parse(body);
    if(["archive","restore","delete"].includes(action)){
      if(user!=="Yuvraj")return reply({error:"Admin access required"},403);
      check(idPattern.test(input.character_id),"Invalid character");
      const result=await db.rpc("manage_character",{o:owner,k:input.character_id,op:action,expected:revision});
      if(result.error)return reply({error:result.error.message==="In use"?"This character is still in a story.":"Library changed. Refresh and retry."},409);
      return reply({ok:true});
    }
    const p=input?.project_id;
    check(typeof p==="string"&&idPattern.test(p),"Invalid project");
    if(batch){
      cleanup=data(await table("stages").delete().eq("id",batch).eq("owner",owner).eq("project",p).select("files").single()).files;
    }
    if(action==="cancel")return reply({ok:true});
    const [history,designs,stored]=await Promise.all([standalone?[]:rows(p),designsFor(),filesFor()]);
    const known=new Set(stored.map(a=>a.sha256));
    const prepared=prepare(input,history,choices,input.assets.map(a=>a.sha256).filter(Boolean),owner,designs,standalone);
    const {doc,prior,issues}=prepared;
    check(revision===prepared.revision,"Newer revision exists. Refresh and review changes.");
    check(!issues.length,issues.join(" "));
    for(const a of doc.assets)check(a.type==="image/webp"&&a.size<1000000,"References must be WebP under 1 MB");
    if(standalone)check(doc.characters[0].version===revision,"Choose how to update this character");
    const files=[...new Map(doc.assets.filter(a=>!known.has(a.sha256)).map(a=>[a.sha256,a])).values()];
    if(action==="stage"&&!batch){
      const stale=data(await table("stages").delete().eq("owner",owner).lt("created_at",new Date(Date.now()-86400000).toISOString()).select("files"));
      for(const row of stale)if(row.files.length)await bucket.remove(row.files.map(f=>f.path));
      if(files.length){
        const usage=await pages(()=>table("assets").select("size").order("owner").order("sha256"));
        check([...usage,...files].reduce((n,a)=>n+a.size,0)<=quota,"Storage full or not enough room. Saved images are safe.");
      }
      const targets=files.map(({sha256,size})=>({sha256,size,path:[owner,p,crypto.randomUUID(),sha256].join("/")}));
      const record=data(await table("stages").insert({owner,project:p,files:targets}).select("id").single());
      const uploads=[];
      for(let i=0;i<targets.length;i+=8)uploads.push(...await Promise.all(targets.slice(i,i+8).map(async f=>({sha256:f.sha256,url:data(await bucket.createSignedUploadUrl(f.path)).signedUrl}))));
      return reply({batch:record.id,uploads});
    }
    check(action==="commit"&&batch&&files.length===cleanup.length,"Retry this upload");
    for(const a of doc.assets){
      const f=cleanup.find(v=>v.sha256===a.sha256);
      if(!f){
        const saved=stored.find(v=>v.sha256===a.sha256);
        check(saved?.size===a.size,"Invalid file mapping");continue;
      }
      const bytes=new Uint8Array(await data(await bucket.download(f.path)).arrayBuffer());
      check(bytes.length===a.size&&await digest(bytes)===a.sha256,"Upload verification failed");
      signature(a.path,bytes);
      const image=sharp(bytes,{limitInputPixels:50000000});
      const meta=await image.metadata();
      check(meta.format==="webp"&&meta.width<=3072&&meta.height<=3072&&(meta.pages||1)===1,"Invalid or animated reference");
      await image.resize(1,1).toBuffer();
    }
    async function old(name,id){
      return id?data(await db.from(name).select("payload").eq("id",id).eq("created_by",owner).single()).payload:null;
    }
    const os=await old("stories",prior?.story_key),ob=await old("story_blueprints",prior?.bp_key);
    const {story,bp}=standalone?{story:null,bp:null}:project(doc,owner,os,ob,reset===true);
    if(standalone)doc.project_id="@library";
    const filesToSave=cleanup;
    cleanup=[];
    const result=await db.rpc("commit_production",{o:owner,d:doc,r:revision,s:story,b:bp,files:filesToSave,os,ob,quota});
    if(result.error){
      if(result.error.code?.match(/^(P0001|23|22)/))cleanup=filesToSave;
      return reply({error:result.error.message==="Storage full"?"Storage full. No images were deleted.":"Save conflict or database error. Refresh the library before retrying."},409);
    }
    return reply({ok:true});
  }catch(e){return reply({error:e.message},400)}
  finally{if(cleanup.length)await bucket.remove(cleanup.map(f=>f.path)).catch(()=>{})}
}
export async function GET(req){return route(req)}
export async function POST(req){return route(req)}
