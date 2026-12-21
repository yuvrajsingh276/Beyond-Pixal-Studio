import test from "node:test";
import assert from "node:assert/strict";
import { preferredChannelSlot, suggestChannelSlot, storiesInPeriod, deadlineItems, productionMetrics, visibleActivity } from "../src/lib/productionInsights.ts";

const story = (id, owner, date, extra={}) => ({ id, code: id, title: id, createdBy: owner, uploadDate: date, format: "Short", ...extra });
test("scheduling uses channel-specific weekly capacity including completed records", () => {
  const rows = [story("a","Advit","2026-12-21",{isCompleted:true}), story("b","Advit","2026-12-23"), story("c","Advit","2026-12-25")];
  assert.equal(suggestChannelSlot(rows,"Short","Advit","2026-12-21"),"2026-12-28");
  assert.equal(suggestChannelSlot(rows,"Short","Shuvashish","2026-12-21"),"2026-12-21");
  assert.equal(preferredChannelSlot(rows,"2026-12-21","Short","Advit","a"),true);
  assert.equal(preferredChannelSlot(rows,"2026-12-22","Short","Advit"),false);
});
test("scheduling crosses years and honors exclusive after-date", () => {
  assert.equal(suggestChannelSlot([],"Short","Advit","2026-12-30","2026-12-31"),"2027-01-01");
  assert.equal(suggestChannelSlot([],"Long-form","Advit","2026-12-21"),"2026-12-22");
  assert.equal(preferredChannelSlot([],"2026-02-30","Short","Advit"),false);
});
test("deadlines avoid duplicate same-day milestones, exclude completed and include open tasks", () => {
  const rows=[story("a","Advit","2026-12-20",{makeByDate:"2026-12-20",workflowTasks:[{id:"t",title:"Audio",assignee:"Advit",dueDate:"2026-12-21",completed:false}]}),story("b","Advit","2026-12-19"),story("c","Advit","2026-12-29")];
  const items=deadlineItems(rows,new Set(["b"]),"2026-12-21");
  assert.deepEqual(items.map(x=>[x.kind,x.daysLeft]),[["Production & upload",-1],["Task",0]]);
});
test("reports count stage, completions and assigned tasks correctly", () => {
  const rows=[story("a","Advit","2026-12-21",{productionStep:4,workflowTasks:[{id:"t",assignee:"Yuvraj",completed:false}]}),story("b","Advit","2026-12-25"),story("c","Shuvashish","2027-01-01")];
  const cohort=storiesInPeriod(rows,"2026-12-21","week");
  const m=productionMetrics(cohort,new Set(["b"]));
  assert.equal(m.total,2); assert.equal(m.completionRate,50); assert.equal(m.stages[3],1); assert.equal(m.stages[5],1); assert.equal(m.openTasks,1);
  assert.equal(m.team.find(x=>x.name==="Yuvraj").tasks,1);
});
test("member history is scoped to their own recorded actions and visible stories", () => {
  const rows=[story("a","Advit","2026-12-21")];
  const activity=[{id:"1",actor:"Advit",target:"a"},{id:"2",actor:"Shuvashish",target:"a"},{id:"3",target:"a"},{id:"4",actor:"Advit",target:"other"}];
  assert.deepEqual(visibleActivity(activity,rows,"Advit",false,false).map(x=>x.id),["1"]);
  assert.equal(visibleActivity(activity,rows,"Yuvraj",true,true).length,4);
});
