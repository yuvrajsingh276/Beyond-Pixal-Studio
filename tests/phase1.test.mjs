import { test } from "node:test";
import assert from "node:assert/strict";
import { readBlueprints, writeBlueprints, findBlueprintForStory, findStoryForBlueprint } from "../src/lib/blueprintStorage.ts";
import { applyScheduledStory, shiftCalendarMonth } from "../src/lib/scheduling.ts";

const blueprint = (id, title, createdBy, extra = {}) => ({ id, title, createdBy, code: "BP-001", script: {}, publishing: {}, parts: [], overallStatus: "Ready", ...extra });
const story = (id, title, createdBy, extra = {}) => ({ id, title, createdBy, code: "BP-001", uploadDate: "2027-01-31", format: "Short", productionStep: 3, ...extra });
const event = (id, date) => ({ id, relatedId: "s1", type: "Publishing Date", date, title: "Test", format: "Short", status: "Planned" });
test("legacy migration keeps records and canonical ID wins", () => {
  const map = new Map([["bps_blueprints_v1",JSON.stringify([blueprint("old","Old","Advit"),blueprint("same","Old title","Advit")])],["bps_blueprints_v2",JSON.stringify([blueprint("same","New title","Advit")])]]);
  const storage = { getItem:key=>map.get(key) ?? null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key) };
  const data = readBlueprints(storage);
  assert.equal(data.length,2);
  assert.equal(data.find(b=>b.id==="same").title,"New title");
  writeBlueprints(data,storage);
  assert.equal(map.has("bps_blueprints_v1"),false);
  assert.equal(readBlueprints(storage).length,2);
});
test("stable link takes precedence over duplicate titles; owners stay isolated", () => {
  const a=blueprint("a","Test","Advit",{storyId:"s1"});
  const other=blueprint("b","Test","Shuvashish");
  const linked=story("s1","Renamed","Advit",{blueprintId:"a"});
  assert.equal(findBlueprintForStory([other,a],linked),a);
  assert.equal(findStoryForBlueprint([story("s2","Test","Shuvashish"),linked],a),linked);
  assert.equal(findBlueprintForStory([other],linked),undefined);
  assert.equal(findBlueprintForStory([blueprint("x","Test","Advit"),blueprint("y","Test","Advit")],story("s3","Test","Advit")),undefined);
});
test("rescheduling updates in place and keeps production progress", () => {
  const initial={stories:[story("s1","Test","Advit",{blueprintId:"a",makeByDate:"2027-01-31"})],calendar:[event("e1","2027-01-31")]};
  const newStory=story("s1","Updated","Advit",{blueprintId:"a",uploadDate:"2027-02-10",productionStep:1});
  const result=applyScheduledStory(initial,newStory,event("e2","2027-02-10"),false,"Advit");
  assert.equal(result.stories.length,1);
  assert.equal(result.calendar.length,1);
  assert.equal(result.stories[0].productionStep,3);
  assert.equal(result.calendar[0].id,"e1");
  assert.equal(result.calendar[0].date,"2027-02-10");
  assert.equal(applyScheduledStory(result,newStory,event("e3","2027-02-10"),false,"Advit").calendar.length,1);
  assert.equal(applyScheduledStory(result,newStory,event("e3","2027-02-10"),false,"Shuvashish"),result);
});
test("month navigation never skips February or year boundaries", () => {
  assert.equal(shiftCalendarMonth(new Date(2027,0,31),1).getMonth(),1);
  assert.equal(shiftCalendarMonth(new Date(2027,2,31),-1).getMonth(),1);
  assert.equal(shiftCalendarMonth(new Date(2027,11,31),1).getFullYear(),2028);
});
