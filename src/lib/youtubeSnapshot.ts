export interface SeoSnapshot {
  id: string;
  videoId: string;
  savedAt: string;
  title: string;
  score: number;
  grade: string;
  description?: string;
  tags?: string[];
  privacyStatus?: "public" | "unlisted" | "private";
  tagCount: number;
  target: "youtube" | "queue";
}

const SNAPSHOT_STORAGE_KEY = "bps_yt_seo_snapshots_v1";

export function loadSeoSnapshots(videoId?: string): SeoSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SeoSnapshot[];
    if (!Array.isArray(list)) return [];
    return videoId ? list.filter((s) => s.videoId === videoId) : list;
  } catch {
    return [];
  }
}

export function saveSeoSnapshot(
  entry: Omit<SeoSnapshot, "id" | "savedAt">
): SeoSnapshot[] {
  if (typeof window === "undefined") return [];
  const next: SeoSnapshot = {
    ...entry,
    id: `snap-${Date.now().toString(36)}`,
    savedAt: new Date().toISOString(),
  };
  const prev = loadSeoSnapshots();
  const updated = [next, ...prev].slice(0, 60);
  try {
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    return [];
  }
  return updated.filter((s) => s.videoId === entry.videoId);
}
