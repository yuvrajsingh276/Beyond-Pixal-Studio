import test from "node:test";
import assert from "node:assert/strict";
import {zipSync,strToU8} from "fflate";
import {template,example} from "../src/lib/packages/sample.mjs";
import {markdown,parseStory,normalize,tasksFor} from "../src/lib/packages/core.mjs";
import {pack,readFiles,signature,unpack} from "../src/lib/packages/archive.mjs";
import {prepare,library} from "../src/lib/packages/versions.mjs";
const read=async z=>readFiles([new File([z],"sample.zip")]);
const {doc,blobs}=await read(await example()),available=[...blobs.keys()];
const first=prepare(doc,[],{"NIB-7":{lock:true}},available);
const history=[{doc:first.doc,revision:1}];
test("OT scene, shot, character and frame assignments",()=>{
 assert.equal(first.frames,1080);assert.equal(first.shots,10);
 assert.equal(first.doc.scenes.length,3);assert.equal(first.doc.scenes[2].shots[3].end_frame,1080);
 assert.deepEqual(first.issues,[]);
 assert.deepEqual(doc.assets.map(a=>a.target),["NIB-7","MOTE-2","NIB-7","MOTE-2","NIB-7"]);
 assert.equal(first.tasks.length,12);assert.ok(first.tasks.every(t=>!t.completed));
});
test("structured Markdown and JSON preserve unknown content and missing assets",async()=>{
 const parsed=parseStory(markdown(doc)+"\n# Editorial Direction\nHold this beat.");
 assert.equal(parsed.additional_notes[0].value,"Hold this beat.");
 assert.deepEqual(parseStory(JSON.stringify(doc)),doc);
 assert.equal(prepare(parsed,[]).missing.length,5);
 const a=doc.assets[0];
 const files=await readFiles([new File([blobs.get(a.sha256)],"main.png")],markdown({...doc,assets:[a]}));
 assert.equal(files.blobs.size,1);assert.equal(files.doc.assets.length,1);
});
test("ZIP round trip preserves pinned links and prevents repeat saves",async()=>{
 const again=await read(await pack(first.doc,a=>blobs.get(a.sha256)));
 assert.deepEqual(again.doc.scenes,first.doc.scenes);
 assert.deepEqual(again.doc.assets,first.doc.assets);
 assert.match(prepare(again.doc,history).issues.join(),/already/);
});
test("design locks, episode reuse, alternative versions, distinct projects",()=>{
 const episode={...first.doc,story_id:"EP-2"};
 assert.equal(prepare(episode,history).issues.length,0);
 assert.equal(library(history,"OT").size,2);
 assert.equal(library(history,"OTHER").size,0);
 assert.throws(()=>prepare(episode,history,{"NIB-7":{action:"update"}}),/locked/);
 const updated=prepare(episode,history,{"NIB-7":{action:"version"}});
 assert.equal(updated.doc.characters[0].version,2);
 assert.equal(first.doc.characters[0].version,1);
 const separate=prepare(episode,history,{"NIB-7":{action:"separate",id:"NEW"}});
 assert.equal(separate.doc.scenes[0].shots[0].character_ids[0],"NEW");
});
test("tasks retain completed work and exclude generative video for OT",()=>{
 const t={...first.tasks[0],completed:true};
 assert.equal(tasksFor(first.doc,"Advit",[t])[0].completed,true);
 assert.equal(tasksFor({...first.doc,tasks:["AI video generation"]},"Advit").length,0);
});
test("timeline validation and invalid file rejection",()=>{
 assert.throws(()=>normalize({...template,duration_seconds:9}),/duration/);
 assert.throws(()=>signature("bad.png",strToU8("hello")),/signature|Invalid/);
 assert.throws(()=>unpack(zipSync({"../story.md":strToU8("test")})),/path/);
 assert.throws(()=>unpack(zipSync({"large.txt":new Uint8Array(300000)})),/compression/);
});

import {groupDesigns,resolveDesign,stats,threshold,usage,cover,asStory} from "../src/lib/packages/gallery.mjs";
test("usage protects stories and scenes and honors the chosen cover",()=>{
 const designs=[{design:{character_id:"A",version:1,name:"A",cover:"two"},refs:[{sha256:"one"},{sha256:"two"}]}];
 const stories=[{cast:[{id:"A",version:1}]},{parts:[{scenes:[{characterIds:["A"]}]}]}];
 assert.equal(usage(stories,"A").length,2);
 assert.equal(cover(groupDesigns(designs).get("A")[0]).sha256,"two");
 const result=stats([{designs,stories,files:[{sha256:"one",size:80},{sha256:"three",size:10}]}],100);
 assert.equal(result.alert,90);
 assert.equal(result.images.filter(a=>!a.used).length,1);
 assert.deepEqual([79,80,89,90,99,100,101].map(threshold),[0,80,80,90,90,100,100]);
});
test("changes apply to previous stories only when requested",()=>{
 const versions=[4,3,2,1].map(version=>({character:{version,applyAll:version===3}}));
 assert.equal(resolveDesign(versions,1).character.version,3);
 assert.equal(resolveDesign(versions,4).character.version,4);
 versions[1].character.applyAll=false;
 assert.equal(resolveDesign(versions,1).character.version,1);
});
test("image-only imports reject retired formats and support pending references",async()=>{
 const input={...template,assets:[{path:"hero.png",target:"A"}],characters:[{character_id:"A",name:"Hero"}]};
 const deferred=prepare({...input,deferReferences:true},[]);
 assert.equal(deferred.issues.length,0);
 assert.deepEqual(deferred.doc.pending_references,[{path:"hero.png",target:"A"}]);
 assert.equal(deferred.doc.assets.length,0);
 for(const ext of ["pdf","mp3","wav","blend","glb","svg"])await assert.rejects(readFiles([new File(["bad"],"file."+ext)],markdown(template)),/Only JPG/);
});
test("new channel library characters can be reused across projects without an episode",()=>{
 const c={character_id:"BOT",name:"Robot"};
 const only=prepare(asStory(c,[]),[],{},[],"Advit",[],true);
 const roster=[{design:only.doc.characters[0],refs:[]}];
 const next=prepare({...template,characters:[c]},[],{},[],"Advit",roster);
 assert.equal(next.matches.length,1);
 const other=prepare({...template,characters:[c]},[],{},[],"Shuvashish",[]);
 assert.equal(other.matches.length,0);
});
