import test from "node:test";
import assert from "node:assert/strict";
import { workflowStep, storyMatches, nextVideoReview, resolveMemberReview, isWorkflowTask } from "../src/lib/productionWorkflow.ts";

const now = "2026-12-21T10:00:00.000Z";
test("legacy stages stay compatible and completed stories remain published", () => {
  assert.equal(workflowStep({}, false), 1);
  assert.equal(workflowStep({ productionStep: 4 }, false), 4);
  assert.equal(workflowStep({ productionStep: 2 }, true), 6);
  assert.equal(workflowStep({ productionStep: NaN }, false), 1);
});
test("search matches title, code and owner without case sensitivity", () => {
  const story = { title: "Space City", code: "BP-023", createdBy: "Advit", logline: "Future" };
  for (const query of [" space ", "bp-023", "ADVIT", "future", ""]) assert.equal(storyMatches(story, query), true);
  assert.equal(storyMatches(story, "other"), false);
});
test("review workflow enforces role, revision notes and resubmission", () => {
  const submitted = nextVideoReview(undefined, "In Review", "Advit", false, "Video ready", now);
  assert.equal(submitted.revision, 1);
  assert.equal(nextVideoReview(submitted, "Approved", "Advit", false, "", now), undefined);
  assert.equal(nextVideoReview(submitted, "Needs Revision", "Yuvraj", true, "", now), undefined);
  const changes = nextVideoReview(submitted, "Needs Revision", "Yuvraj", true, "Fix audio", now);
  assert.equal(changes.revision, 2);
  const resubmitted = nextVideoReview(changes, "In Review", "Advit", false, "Fixed", now);
  assert.equal(resubmitted.revision, 3);
  const approved = nextVideoReview(resubmitted, "Approved", "Yuvraj", true, "Good", now);
  assert.equal(approved.status, "Approved");
  assert.equal(resolveMemberReview(approved, submitted, "Advit"), approved);
  assert.equal(resolveMemberReview(undefined, { ...submitted, status: "Approved" }, "Advit"), undefined);
  assert.deepEqual(resolveMemberReview(changes, resubmitted, "Advit"), resubmitted);
});
test("tasks validate supported assignees, required title and date", () => {
  const task = { id: "t1", title: "Render", assignee: "Advit", dueDate: "2026-12-24", completed: false };
  assert.equal(isWorkflowTask(task), true);
  assert.equal(isWorkflowTask({ ...task, title: " " }), false);
  assert.equal(isWorkflowTask({ ...task, assignee: "unknown" }), false);
  assert.equal(isWorkflowTask({ ...task, dueDate: "" }), false);
});
