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
 assert.deepEqual(doc.assets.map(a=>a.target),["NIB-7","MOTE-2","NIB-7","MOTE-2","SC01_SH01"]);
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
