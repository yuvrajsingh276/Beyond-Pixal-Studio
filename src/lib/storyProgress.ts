import type { StudioState } from "../types/studio";

/** Keep every completion representation consistent; never mutate another owner's story. */
export function applyStoryProgress(state: StudioState, storyId: string, step: number, isAdmin: boolean, currentUser: string, now: string): StudioState {
  const story = state.stories.find((item) => item.id === storyId);
  if (!story || (!isAdmin && (story.createdBy || "Yuvraj") !== currentUser) || !Number.isFinite(step)) return state;
  const nextStep = Math.max(1, Math.min(6, Math.trunc(step)));
  const completed = nextStep === 6;
  const events = state.calendar.filter((event) => event.relatedId === storyId);
  const previousCompleted = Boolean(story.isCompleted) ||
    state.projects.some((project) => project.storyId === storyId && project.stage === "Complete") ||
    state.publishing.some((record) => record.storyId === storyId && record.publishedStatus === "Published") ||
    (events.length > 0 && events.every((event) => event.status === "Done"));
  return {
    ...state,
    stories: state.stories.map((item) => item.id === storyId ? { ...item, productionStep: nextStep, isCompleted: completed, updatedAt: now } : item),
    calendar: state.calendar.map((event) => event.relatedId === storyId && (completed || previousCompleted) ? { ...event, status: completed ? "Done" : "Planned" } : event),
    projects: state.projects.map((project) => project.storyId === storyId && (completed || project.stage === "Complete") ? { ...project, stage: completed ? "Complete" : "Pre-production", updatedAt: now } : project),
    publishing: state.publishing.map((record) => record.storyId === storyId && (completed || record.publishedStatus === "Published") ? { ...record, publishedStatus: completed ? "Published" : "Draft", updatedAt: now } : record),
  };
}
