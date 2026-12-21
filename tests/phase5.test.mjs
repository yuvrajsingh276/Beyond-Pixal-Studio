import test from "node:test";
import assert from "node:assert/strict";
import { applyStoryProgress } from "../src/lib/storyProgress.ts";
import { applyScheduledStory } from "../src/lib/scheduling.ts";
const now = "2026-12-21T12:00:00Z";
const state = {stories:[{id:"one",createdBy:"Advit",productionStep:4,isCompleted:false},{id:"two",createdBy:"Shuvashish",productionStep:1}],calendar:[{relatedId:"one",status:"Planned"},{relatedId:"two",status:"Done"}],projects:[{storyId:"one",stage:"Editing"},{storyId:"two",stage:"Complete"}],publishing:[{storyId:"one",publishedStatus:"Ready"},{storyId:"two",publishedStatus:"Published"}]};
test("marking published synchronizes story, calendar, project and publishing records",()=>{
  const next=applyStoryProgress(state,"one",6,false,"Advit",now);
  assert.equal(next.stories[0].isCompleted,true);
  assert.equal(next.calendar[0].status,"Done");
  assert.equal(next.projects[0].stage,"Complete");
  assert.equal(next.publishing[0].publishedStatus,"Published");
  assert.equal(next.stories[1],state.stories[1]);
  const reopened=applyStoryProgress(next,"one",4,false,"Advit",now);
  assert.equal(reopened.stories[0].isCompleted,false);
  assert.equal(reopened.calendar[0].status,"Planned");
  assert.equal(reopened.projects[0].stage,"Pre-production");
  assert.equal(reopened.publishing[0].publishedStatus,"Draft");
});
test("unauthorized progress changes are rejected and active milestones are preserved",()=>{
  assert.equal(applyStoryProgress(state,"one",6,false,"Shuvashish",now),state);
  assert.equal(applyStoryProgress(state,"one",NaN,true,"Yuvraj",now),state);
  const active={...state,calendar:[{relatedId:"one",status:"Done"},{relatedId:"one",status:"Planned"}]};
  const changed=applyStoryProgress(active,"one",3,false,"Advit",now);
  assert.equal(changed.calendar[0].status,"Done");
  assert.equal(changed.projects[0].stage,"Editing");
  assert.equal(changed.publishing[0].publishedStatus,"Ready");
});
test("explicit admin transfer preserves tasks and updates ownership-compatible assignees",()=>{
  const one={...state.stories[0],uploadDate:"2027-01-01",workflowTasks:[{id:"a",assignee:"Advit",completed:true},{id:"b",assignee:"Yuvraj",completed:false}]};
  const next=applyScheduledStory({...state,stories:[one]}, {...one,createdBy:"Shuvashish",uploadDate:"2027-01-02"}, {id:"event",relatedId:"one",type:"Publishing Date",date:"2027-01-02"},true,"Yuvraj");
  assert.equal(next.stories[0].workflowTasks[0].assignee,"Shuvashish");
  assert.equal(next.stories[0].workflowTasks[0].completed,true);
  assert.equal(next.stories[0].workflowTasks[1].assignee,"Yuvraj");
});
