import type { BlueprintStory } from "../types/blueprint";
import type { Story } from "../types/studio";

export const BLUEPRINT_STORAGE_KEY = "bps_blueprints_v2";
const LEGACY_KEY = "bps_blueprints_v1";

function readList(storage: Storage, key: string): BlueprintStory[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed.filter((b): b is BlueprintStory => Boolean(b && typeof b.id === "string" && typeof b.title === "string" && b.script && b.publishing && Array.isArray(b.parts))) : [];
  } catch { return []; }
}

// Current records take precedence by ID; legacy-only records are retained.
export function mergeBlueprints(primary: BlueprintStory[], secondary: BlueprintStory[]): BlueprintStory[] {
  return [...new Map([...secondary, ...primary].map((b) => [b.id, b])).values()];
}

export function readBlueprints(storage: Storage = window.localStorage): BlueprintStory[] {
  return mergeBlueprints(readList(storage, BLUEPRINT_STORAGE_KEY), readList(storage, LEGACY_KEY));
}

export function writeBlueprints(list: BlueprintStory[], storage: Storage = window.localStorage): void {
  storage.setItem(BLUEPRINT_STORAGE_KEY, JSON.stringify(list));
  // Retire legacy storage only after a successful canonical write.
  storage.removeItem(LEGACY_KEY);
}

const owner = (value?: string) => value || "Yuvraj";
const normalized = (value: string) => value.trim().toLowerCase();
function unique<T>(values: T[]): T | undefined { return values.length === 1 ? values[0] : undefined; }

export function findBlueprintForStory(list: BlueprintStory[], story: Story): BlueprintStory | undefined {
  const scoped = list.filter((b) => owner(b.createdBy) === owner(story.createdBy));
  if (story.blueprintId) return scoped.find((b) => b.id === story.blueprintId);
  const linked = unique(scoped.filter((b) => b.storyId === story.id));
  if (linked) return linked;
  const unlinked = scoped.filter((b) => !b.storyId);
  return unique(unlinked.filter((b) => b.code === story.code && normalized(b.title) === normalized(story.title)))
    ?? unique(unlinked.filter((b) => normalized(b.title) === normalized(story.title)));
}

export function findStoryForBlueprint(stories: Story[], blueprint: BlueprintStory): Story | undefined {
  const scoped = stories.filter((s) => owner(s.createdBy) === owner(blueprint.createdBy));
  if (blueprint.storyId) return scoped.find((s) => s.id === blueprint.storyId);
  const linked = unique(scoped.filter((s) => s.blueprintId === blueprint.id));
  if (linked) return linked;
  if (blueprint.overallStatus !== "Ready" && blueprint.overallStatus !== "Completed") return undefined;
  const unlinked = scoped.filter((s) => !s.blueprintId);
  return unique(unlinked.filter((s) => s.code === blueprint.code && normalized(s.title) === normalized(blueprint.title)))
    ?? unique(unlinked.filter((s) => normalized(s.title) === normalized(blueprint.title)));
}
