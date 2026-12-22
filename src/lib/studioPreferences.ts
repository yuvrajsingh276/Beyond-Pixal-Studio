import type { VideoFormat } from "@/types/studio";
import { createEmptyBlueprint } from "@/data/blueprintSample";

export type Defaults = { format: VideoFormat; hashtags: string; playlist: string };
export const defaultsKey = (owner: string) => "bps_channel_defaults_v1:" + owner;
export function channelDefaults(owner: string): Defaults {
  const fallback: Defaults = { format: "Short", hashtags: "", playlist: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(defaultsKey(owner)) || "null");
    if (saved) return {format: saved.format === "Long-form" ? "Long-form" : "Short",
      hashtags: String(saved.hashtags ?? ""), playlist: String(saved.playlist ?? "")};
    const previous = JSON.parse(localStorage.getItem("beyond_pixels_studio_v3") || "{}");
    if (previous.settings?.defaultFormat === "Long-form") fallback.format = "Long-form";
  } catch { /* Use empty channel defaults. */ }
  return fallback;
}
export function newDraft(code: string, owner: string, format?: VideoFormat) {
  const prefs = channelDefaults(owner);
  const draft = createEmptyBlueprint(code, format ?? prefs.format, owner);
  draft.publishing.hashtags = prefs.hashtags;
  draft.publishing.playlist = prefs.playlist;
  return { ...draft, initialPublishingDefaults: { hashtags: prefs.hashtags, playlist: prefs.playlist } };
}
