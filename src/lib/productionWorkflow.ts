import type { Story, StoryWorkflowTask, VideoReview } from "../types/studio";

export const MAX_STORY_TASKS = 50;

export function workflowStep(story: Pick<Story, "productionStep">, completed: boolean): number {
  if (completed) return 6;
  const step = story.productionStep ?? 1;
  return Number.isFinite(step) ? Math.min(5, Math.max(1, Math.trunc(step))) : 1;
}

export function storyMatches(story: Story, query: string): boolean {
  const term = query.trim().toLowerCase();
  return !term || [story.title, story.code, story.createdBy || "Yuvraj", story.logline].some((value) => (value || "").toLowerCase().includes(term));
}

export function isVideoReview(value: unknown): value is VideoReview {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<VideoReview>;
  return (v.status === "In Review" || v.status === "Approved" || v.status === "Needs Revision") &&
    typeof v.revision === "number" && Number.isSafeInteger(v.revision) && v.revision > 0 &&
    typeof v.by === "string" && ["Yuvraj", "Shuvashish", "Advit"].includes(v.by) &&
    typeof v.note === "string" && v.note.length <= 1000 &&
    typeof v.updatedAt === "string" && v.updatedAt.length <= 40 && Number.isFinite(Date.parse(v.updatedAt));
}

export function nextVideoReview(previous: VideoReview | undefined, status: VideoReview["status"], user: string, isAdmin: boolean, note: string, now: string): VideoReview | undefined {
  if (status === "In Review") {
    if (previous && previous.status !== "Needs Revision") return undefined;
  } else {
    if (!isAdmin || previous?.status !== "In Review") return undefined;
    if (status === "Needs Revision" && !note.trim()) return undefined;
  }
  return { status, revision: (previous?.revision ?? 0) + 1, by: user, note: note.trim().slice(0, 1000), updatedAt: now };
}

// A non-admin may submit or resubmit, but cannot forge or overwrite a review decision.
export function resolveMemberReview(previous: unknown, incoming: unknown, user: string): VideoReview | undefined {
  const current = isVideoReview(previous) ? previous : undefined;
  if (!isVideoReview(incoming) || incoming.status !== "In Review" || incoming.by !== user ||
      incoming.revision !== (current?.revision ?? 0) + 1) return current;
  return nextVideoReview(current, "In Review", user, false, incoming.note, incoming.updatedAt) ?? current;
}

// Preserve a newer existing decision when an admin has a stale browser snapshot.
export function resolveAdminReview(previous: unknown, incoming: unknown): VideoReview | undefined {
  const current = isVideoReview(previous) ? previous : undefined;
  if (!isVideoReview(incoming)) return current;
  return !current || incoming.revision > current.revision ? incoming : current;
}

export function isWorkflowTask(value: unknown): value is StoryWorkflowTask {
  if (!value || typeof value !== "object") return false;
  const task = value as Partial<StoryWorkflowTask>;
  return typeof task.id === "string" && task.id.length > 0 && task.id.length <= 128 &&
    typeof task.title === "string" && task.title.trim().length > 0 && task.title.length <= 120 &&
    typeof task.assignee === "string" && ["Yuvraj", "Shuvashish", "Advit"].includes(task.assignee) &&
    typeof task.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) &&
    typeof task.completed === "boolean";
}
