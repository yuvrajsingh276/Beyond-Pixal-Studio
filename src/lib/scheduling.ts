import type { CalendarEvent, Story, StudioState } from "../types/studio";

// A schedule operation updates the same story ID and its publishing event.
// Existing pipeline progress and other production records stay intact.
export function applyScheduledStory(prev: StudioState, story: Story, event: CalendarEvent, isAdmin: boolean, currentUser: string): StudioState {
  const current = prev.stories.find((st) => st.id === story.id);
  if (!current) return { ...prev, stories: [story, ...prev.stories], calendar: [event, ...prev.calendar] };
  if (!isAdmin && (current.createdBy || "Yuvraj") !== currentUser) return prev;
  const hasPublishingEvent = prev.calendar.some((item) => item.relatedId === story.id && item.type === "Publishing Date");
  return {
    ...prev,
    stories: prev.stories.map((st) => st.id === story.id ? {
      ...st, blueprintId: story.blueprintId || st.blueprintId, title: story.title,
      format: story.format, uploadDate: story.uploadDate, createdBy: story.createdBy,
      makeByDate: st.makeByDate === st.uploadDate ? story.uploadDate : st.makeByDate,
      shortsPlanned: story.shortsPlanned, updatedAt: story.updatedAt,
      workflowTasks: st.workflowTasks?.map((task) => (st.createdBy || "Yuvraj") !== (story.createdBy || "Yuvraj") && task.assignee !== "Yuvraj" ? { ...task, assignee: story.createdBy || "Yuvraj" } : task),
    } : st),
    calendar: [...prev.calendar.map((item) => item.relatedId === story.id && item.type === "Publishing Date"
      ? { ...item, date: event.date, title: story.title, format: story.format, createdBy: story.createdBy } : item),
      ...(hasPublishingEvent ? [] : [event])],
  };
}

export function shiftCalendarMonth(date: Date, direction: -1 | 1): Date {
  return new Date(date.getFullYear(), date.getMonth() + direction, 1);
}
