import type { BlueprintStory } from "../types/blueprint";

type Row = { id: string; createdBy?: string; _localRevision?: string };

// Persist this marker with the record so a reload cannot forget unsent edits.
export function edited<T extends Row>(row: T, revision = crypto.randomUUID()): T {
  return { ...row, _localRevision: revision };
}

export function pending(row: Row) {
  return Boolean(row._localRevision);
}

export function clean<T extends Row>(row: T): T {
  const copy = { ...row };
  delete copy._localRevision;
  return copy;
}

export function acknowledge<T extends Row>(rows: T[], sent: T[]): T[] {
  const versions = new Map(sent.map(r => [r.id, r._localRevision]));
  return rows.map(r => pending(r) && versions.get(r.id) === r._localRevision ? clean(r) : r);
}

export function reconcile<T extends Row>(cloud: T[], local: T[], retainLocal = false): T[] {
  const byId = new Map(cloud.map(r => [r.id, clean(r)]));
  for (const row of local) {
    const remote = byId.get(row.id);
    if ((!remote && retainLocal) || (pending(row) && (!remote || remote.createdBy === row.createdBy))) {
      byId.set(row.id, row);
    }
  }
  return [...byId.values()];
}

export function hasBlueprintContent(b: BlueprintStory) {
  const p = b.publishing;
  return Boolean(pending(b) || b.cast?.length || b.comments?.length || b.storyId || [
    b.title, b.shortDescription, b.fullConcept, b.script.hook, b.script.fullNarration,
    p.videoTitle, p.description, p.tags, b.alternativeTitles, p.thumbnailPrompt,
    p.thumbnailName, p.thumbnailDataUrl, p.youtubeUrl, p.publishingDate,
  ].some(value => value?.trim()) ||
    (p.hashtags != null && p.hashtags !== (b.initialPublishingDefaults?.hashtags ?? "#beyondpixels #3danimation #hinglish")) ||
    (p.playlist != null && p.playlist !== (b.initialPublishingDefaults?.playlist ?? "What If? — 3D Simulations")) ||
    b.parts.some(part => part.scenes.some(s => s.visualDescription?.trim() || s.exactNarration?.trim() || s.animationDescription?.trim())));
}

export function chooseDraft(rows: BlueprintStory[], owner: string, search: string) {
  const query = new URLSearchParams(search);
  if (query.get("create")==="1") return undefined;
  const id = query.get("blueprint");
  const code = query.get("code");
  const allowed = rows.filter(b => b.createdBy === owner);
  if (!id && !code) return allowed.find(b => !b.storyId && b.overallStatus !== "Ready" &&
    b.overallStatus !== "Completed" && hasBlueprintContent(b));
  const matches = allowed.filter(b => id ? b.id === id : b.code.toLowerCase() === code?.toLowerCase());
  return matches.length === 1 ? matches[0] : undefined;
}

// Keep writes ordered even across editor remounts. Skip superseded queued work.
let tail = Promise.resolve();
export function saveRows(key: "stories" | "blueprints", rows: Row[], cancelled: () => boolean) {
  const write = tail.then(async () => {
    if (cancelled()) return;
    const res = await fetch("/api/studio/sync", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: rows.map(clean) }),
    });
    const result = await res.json();
    if (!res.ok || !result.ok || !result.configured) throw new Error("Cloud save failed");
  });
  tail = write.catch(() => {});
  return write;
}

// Keep comments already saved by another editor when an older draft syncs.
export function mergeFeedback(saved: BlueprintStory["comments"] = [], incoming: unknown, user:string, now:string) {
  const entries = new Map((Array.isArray(saved)?saved:[]).filter(c=>c?.id).map(c=>[c.id,c]));
  if(Array.isArray(incoming)) for(const c of incoming) {
    if(!c || typeof c.id!=="string" || !c.id || c.id.length>128 || entries.has(c.id) ||
      typeof c.text!=="string" || !c.text.trim() || c.text.length>1000) continue;
    entries.set(c.id,{id:c.id,text:c.text.trim(),author:user,createdAt:now,target:"Story"});
  }
  return [...entries.values()];
}
