import type { ActivityLog, Story, VideoFormat } from "../types/studio";

const DAY = 86400000;
const PREFERRED: Record<VideoFormat, number[]> = { Short: [1, 3, 5], "Long-form": [0, 2, 4, 6] };
const LIMIT: Record<VideoFormat, number> = { Short: 3, "Long-form": 1 };
type SlotStory = Pick<Story, "id" | "format" | "uploadDate" | "createdBy">;

export function localDateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
function dayNumber(date?: string): number | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const dateMs = Date.parse(date + "T00:00:00Z");
  if (!Number.isFinite(dateMs) || new Date(dateMs).toISOString().slice(0, 10) !== date) return null;
  return dateMs / DAY;
}
function dayKey(day: number): string { return new Date(day * DAY).toISOString().slice(0, 10); }
function weekday(day: number): number { return new Date(day * DAY).getUTCDay(); }
function week(day: number): number { return day - weekday(day); }

export function preferredChannelSlot(stories: SlotStory[], date: string, format: VideoFormat, owner: string, excludeId?: string): boolean {
  const day = dayNumber(date);
  if (day === null || !PREFERRED[format].includes(weekday(day))) return false;
  const occupied = stories.filter((story) => story.id !== excludeId && story.format === format && (story.createdBy || "Yuvraj") === owner)
    .map((story) => dayNumber(story.uploadDate)).filter((value): value is number => value !== null);
  return !occupied.includes(day) && occupied.filter((value) => week(value) === week(day)).length < LIMIT[format];
}

export function suggestChannelSlot(stories: SlotStory[], format: VideoFormat, owner: string, today: string, after?: string, excludeId?: string): string {
  const first = dayNumber(today);
  if (first === null) throw new Error("Invalid scheduling date");
  const afterDay = dayNumber(after);
  const start = Math.max(first, afterDay === null ? first : afterDay + 1);
  // Each occupied week requires at least one existing record. Search enough weeks
  // for a genuinely available preferred slot rather than returning a booked fallback.
  for (let offset = 0; offset < (stories.length + 3) * 7; offset++) {
    const date = dayKey(start + offset);
    if (preferredChannelSlot(stories, date, format, owner, excludeId)) return date;
  }
  throw new Error("Unable to find an open production slot");
}

export type ReportPeriod = "all" | "week" | "month";
export function storiesInPeriod(stories: Story[], today: string, period: ReportPeriod): Story[] {
  if (period === "all") return stories;
  const current = dayNumber(today);
  if (current === null) return [];
  return stories.filter((story) => {
    const scheduled = dayNumber(story.uploadDate);
    return scheduled !== null && (period === "week" ? week(scheduled) === week(current) : story.uploadDate?.slice(0, 7) === today.slice(0, 7));
  });
}

export interface DeadlineItem {
  id: string; storyId: string; title: string; kind: "Production" | "Upload" | "Production & upload" | "Task";
  owner: string; date: string; daysLeft: number;
}
export function deadlineItems(stories: Story[], completedIds: ReadonlySet<string>, today: string, horizon = 7): DeadlineItem[] {
  const current = dayNumber(today);
  if (current === null) return [];
  const items: DeadlineItem[] = [];
  const add = (story: Story, id: string, title: string, kind: DeadlineItem["kind"], owner: string, date?: string) => {
    const due = dayNumber(date);
    if (due === null || !date || due - current > horizon) return;
    items.push({ id, storyId: story.id, title, kind, owner, date, daysLeft: due - current });
  };
  for (const story of stories) {
    const owner = story.createdBy || "Yuvraj";
    if (!completedIds.has(story.id)) {
      if (story.makeByDate && story.makeByDate === story.uploadDate) add(story, story.id + ":both", story.title, "Production & upload", owner, story.uploadDate);
      else {
        add(story, story.id + ":production", story.title, "Production", owner, story.makeByDate);
        add(story, story.id + ":upload", story.title, "Upload", owner, story.uploadDate);
      }
    }
    for (const task of story.workflowTasks ?? []) if (!task.completed) add(story, story.id + ":" + task.id, task.title, "Task", task.assignee, task.dueDate);
  }
  return items.sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title));
}

export function productionMetrics(stories: Story[], completedIds: ReadonlySet<string>) {
  const stages = Array<number>(6).fill(0);
  const team = new Map<string, { name: string; stories: number; completed: number; tasks: number; open: number }>();
  const member = (name: string) => {
    if (!team.has(name)) team.set(name, { name, stories: 0, completed: 0, tasks: 0, open: 0 });
    return team.get(name)!;
  };
  let completed = 0, tasks = 0, openTasks = 0, review = 0, shorts = 0;
  for (const story of stories) {
    const done = completedIds.has(story.id);
    const owner = member(story.createdBy || "Yuvraj");
    owner.stories++;
    if (done) { completed++; owner.completed++; }
    if (story.format === "Short") shorts++;
    if (story.videoReview?.status === "In Review") review++;
    const step = story.productionStep ?? 1;
    const stage = done ? 6 : Number.isFinite(step) ? Math.max(1, Math.min(5, Math.trunc(step))) : 1;
    stages[stage - 1]++;
    for (const task of story.workflowTasks ?? []) {
      const assignee = member(task.assignee);
      assignee.tasks++; tasks++;
      if (!task.completed) { assignee.open++; openTasks++; }
    }
  }
  return { total: stories.length, completed, active: stories.length - completed, completionRate: stories.length ? Math.round(completed / stories.length * 100) : 0, stages, shorts, longs: stories.length - shorts, tasks, openTasks, review, team: [...team.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

// Local activity has no server-side audit guarantee. Never reveal legacy or
// other-user entries to a member simply because they share a browser.
export function visibleActivity(activity: ActivityLog[], stories: Story[], currentUser: string, isAdmin: boolean, allChannels: boolean): ActivityLog[] {
  const ids = new Set(stories.flatMap((story) => [story.id, story.code]));
  return activity.filter((entry) => isAdmin ? allChannels || ids.has(entry.target) : entry.actor === currentUser && ids.has(entry.target));
}
