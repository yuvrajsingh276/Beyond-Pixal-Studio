import assert from "node:assert/strict";
import sharp from "sharp";
import {example} from "../src/lib/packages/sample.mjs";
import {readFiles,digest} from "../src/lib/packages/archive.mjs";
import {createClient} from "@supabase/supabase-js";
const {request}=await import("/tmp/bps-http/node_modules/playwright/index.mjs");
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(url,"http://127.0.0.1:54321");
const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY);
const endpoint="/api/packages?owner=Advit";
const {doc:input,blobs:raw}=await readFiles([new File([await example()],"OT.zip")]);
const blobs=new Map();
for(const a of input.assets){
  const b=await sharp(raw.get(a.sha256)).webp().toBuffer();
  a.path=a.path.replace(".png",".webp");a.sha256=await digest(b);a.type="image/webp";a.size=b.length;
  blobs.set(a.sha256,b);
}
async function login(){
  const client=await request.newContext({baseURL:"http://localhost:3100",timeout:90000});
  const res=await client.post("/api/auth/login",{data:{username:"Advit",password:process.env.ADVIT_PASSWORD}});
  assert.equal(res.status(),200,"Studio fixture login");
  return client;
}
async function json(res){
  if(!res.ok())throw Error("Studio API "+res.status()+" "+(await res.json().catch(()=>({}))).error);
  return res.json();
}
const first=await login();
const post=async data=>json(await first.post(endpoint,{data}));
const body={input,revision:1,choices:{"NIB-7":{lock:true}}};
const stage=await post({...body,action:"stage"});
assert.equal(stage.uploads.length,blobs.size);
for(const u of stage.uploads){
  const res=await fetch(u.url,{method:"PUT",headers:{"Content-Type":"application/octet-stream","x-upsert":"false"},body:blobs.get(u.sha256)});
  assert.ok(res.ok,"Private upload HTTP "+res.status);
}
await post({...body,action:"commit",batch:stage.batch});
const second=await login();
const {rows}=await json(await second.get(endpoint));
assert.equal(rows.length,1);
assert.equal(rows[0].doc.characters[0].locked,true);
for(const a of rows[0].doc.assets){
  const data=await json(await second.get(endpoint+"&project=OT&hash="+a.sha256));
  const res=await fetch(data.url);
  assert.equal(res.status,200);
  assert.equal(await digest(await res.arrayBuffer()),a.sha256);
}
const saved=await db.from("stories").select("payload").single();
assert.equal(saved.error,null);
assert.equal(saved.data.payload.workflowTasks.filter(t=>!t.completed).length,12);
const update={...body,revision:2,input:{...input,title:"Updated coffee machine"},choices:{"NIB-7":{action:"reuse"}}};
const a=await post({...update,action:"stage"});
const b=await post({...update,action:"stage"});
assert.equal(a.uploads.length,0);
await post({...update,action:"commit",batch:a.batch});
assert.equal((await first.post(endpoint,{data:{...update,action:"commit",batch:b.batch}})).status(),400);
const latest=await json(await second.get(endpoint));
assert.equal(latest.rows.length,2);
assert.equal(latest.rows[0].doc.title,update.input.title);
assert.equal((await db.from("production_designs").select("*")).data.length,2);
assert.equal((await db.from("production_stages").select("*")).data.length,0);
console.log("PASS: private signed upload, independent login, byte verification, pending tasks, character reuse, stale revision rejection");
const gallery=await json(await second.get(endpoint+"&gallery=1"));
assert.equal(gallery.stories[0].cast.length,2);
assert.equal(gallery.designs.length,2);
assert.equal((await second.get(endpoint+"&storage=1")).status(),403);
assert.equal((await second.post(endpoint,{data:{action:"delete",input:{character_id:"NIB-7"},revision:1}})).status(),403);
assert.ok((await db.rpc("manage_character",{o:"Advit",k:"NIB-7",op:"delete",expected:1})).error);
const single={input:{schema_version:"1.0",project_id:"CastLibrary",story_id:"BOT",title:"Bot",characters:[{character_id:"BOT",name:"Bot"}],assets:[{...input.assets[0],target:"BOT"}]},standalone:true,revision:1,choices:{}};
const staged=await post({...single,action:"stage"});
assert.equal(staged.uploads.length,0);
await post({...single,batch:staged.batch,action:"commit"});
assert.equal((await db.from("stories").select("id")).data.length,1);
for(const op of ["archive","restore","delete"])assert.equal((await db.rpc("manage_character",{o:"Advit",k:"BOT",op,expected:1})).error,null);
console.log("PASS: independent character, channel deduplication, archive, restore, in-use protection and admin permissions");
await first.dispose();
await second.dispose();
