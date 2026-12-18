"use client";

import React, { useState } from "react";
import {
  Send,
  Plus,
  CheckCircle2,
  Circle,
  Image as ImageIcon,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  EmptyState,
  LocalOnlyBanner,
  PageHeader,
  SampleBadge,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { PublishingRecord } from "@/types/studio";

export default function PublishingPage() {
  const { state, updateState, canEdit } = useStudio();
  const [selectedId, setSelectedId] = useState<string>(
    state.publishing[0]?.id ?? ""
  );
  const [newTag, setNewTag] = useState("");
  const [newCheckItem, setNewCheckItem] = useState("");

  const active =
    state.publishing.find((p) => p.id === selectedId) ??
    state.publishing[0] ??
    null;

  const patchRecord = (id: string, patch: Partial<PublishingRecord>) => {
    if (!canEdit) return;
    updateState((prev) => ({
      ...prev,
      publishing: prev.publishing.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const createRecord = () => {
    if (!canEdit) return;
    const created: PublishingRecord = {
      id: uid("pub"),
      projectId: state.projects[0]?.id ?? "",
      storyId: state.stories[0]?.id ?? "",
      youtubeTitle: "New YouTube Video Title",
      description: "",
      tags: ["beyond pixels studio", "3d animation"],
      playlist: "What If? — 3D Simulations",
      visibility: "Private",
      scheduledDate: "2026-12-31",
      checklist: [
        { id: uid("chk"), label: "Final master exported & QC checked", done: false },
        { id: uid("chk"), label: "Thumbnail uploaded & mobile tested", done: false },
        { id: uid("chk"), label: "Title, description & tags finalized", done: false },
      ],
      finalVideoLink: "",
      publishedStatus: "Draft",
      updatedAt: new Date().toISOString(),
    };
    updateState(
      (prev) => ({ ...prev, publishing: [created, ...prev.publishing] }),
      { action: "Created publishing draft", module: "Publishing Manager", target: created.youtubeTitle }
    );
    setSelectedId(created.id);
  };

  const handleThumbnailPick = (id: string, file: File) => {
    if (!canEdit) return;
    const reader = new FileReader();
    reader.onload = () => {
      patchRecord(id, {
        thumbnailName: file.name,
        thumbnailDataUrl: typeof reader.result === "string" ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Publishing Manager"
        subtitle="Prepare YouTube metadata, thumbnails, visibility, schedules, and launch checklists."
        actions={
          canEdit && (
            <button onClick={createRecord} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              New Launch Prep
            </button>
          )
        }
      />

      <LocalOnlyBanner
        feature="Publishing Preparation"
        detail="Manages YouTube launch preparation locally. Direct YouTube publishing requires a separate YouTube Data API integration and OAuth authorization."
      />

      {state.publishing.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {state.publishing.map((pub) => (
            <button
              key={pub.id}
              onClick={() => setSelectedId(pub.id)}
              className={`min-h-[42px] shrink-0 rounded-xl border px-3.5 py-2 text-xs transition ${
                active?.id === pub.id
                  ? "border-[#2769E8] bg-[#162038] text-white"
                  : "border-[#A7B8D9]/15 bg-[#10172A] text-[#A7B8D9]"
              }`}
            >
              {pub.youtubeTitle.slice(0, 40)}
              {pub.youtubeTitle.length > 40 ? "..." : ""} ({pub.publishedStatus})
            </button>
          ))}
        </div>
      )}

      {!active ? (
        <EmptyState
          icon={<Send className="h-6 w-6" />}
          title="No publishing records yet"
          description="Create a publishing prep record for your upcoming YouTube release."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Metadata Form */}
          <Card className="p-5 space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    active.publishedStatus === "Published"
                      ? "green"
                      : active.publishedStatus === "Scheduled"
                      ? "blue"
                      : "amber"
                  }
                >
                  {active.publishedStatus}
                </Badge>
                {active.isSample && <SampleBadge />}
              </div>
              {canEdit && (
                <button
                  onClick={() => {
                    updateState((prev) => ({
                      ...prev,
                      publishing: prev.publishing.filter((p) => p.id !== active.id),
                    }));
                    setSelectedId("");
                  }}
                  className="text-xs text-rose-400 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
            </div>

            <div>
              <div className="flex justify-between">
                <label className={labelClass}>YouTube Title</label>
                <span className="text-[11px] text-[#A7B8D9]">
                  {active.youtubeTitle.length} / 100 chars
                </span>
              </div>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={active.youtubeTitle}
                onChange={(e) =>
                  patchRecord(active.id, { youtubeTitle: e.target.value, isSample: false })
                }
              />
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                rows={5}
                disabled={!canEdit}
                className={inputClass + " min-h-[120px]"}
                value={active.description}
                onChange={(e) => patchRecord(active.id, { description: e.target.value })}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Playlist</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={active.playlist}
                  onChange={(e) => patchRecord(active.id, { playlist: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Scheduled Date</label>
                <input
                  type="date"
                  className={inputClass}
                  disabled={!canEdit}
                  value={active.scheduledDate}
                  onChange={(e) => patchRecord(active.id, { scheduledDate: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Visibility</label>
                <select
                  className={inputClass}
                  disabled={!canEdit}
                  value={active.visibility}
                  onChange={(e) =>
                    patchRecord(active.id, {
                      visibility: e.target.value as PublishingRecord["visibility"],
                    })
                  }
                >
                  <option value="Private">Private</option>
                  <option value="Unlisted">Unlisted</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Public">Public</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Published Status</label>
                <select
                  className={inputClass}
                  disabled={!canEdit}
                  value={active.publishedStatus}
                  onChange={(e) =>
                    patchRecord(active.id, {
                      publishedStatus: e.target.value as PublishingRecord["publishedStatus"],
                    })
                  }
                >
                  <option value="Draft">Draft</option>
                  <option value="Ready">Ready</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Published">Published</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Final Video Link</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  className={inputClass}
                  placeholder="https://youtu.be/..."
                  disabled={!canEdit}
                  value={active.finalVideoLink}
                  onChange={(e) => patchRecord(active.id, { finalVideoLink: e.target.value })}
                />
                {active.finalVideoLink && (
                  <a
                    href={active.finalVideoLink}
                    target="_blank"
                    rel="noreferrer"
                    className={secondaryBtnClass + " px-3"}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            <div>
              <label className={labelClass}>Tags & Keywords</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {active.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2769E8]/30 bg-[#080B18] px-2.5 py-1 text-xs text-[#7FB0FF]"
                  >
                    {tag}
                    {canEdit && (
                      <button
                        onClick={() =>
                          patchRecord(active.id, {
                            tags: active.tags.filter((_, idx) => idx !== i),
                          })
                        }
                        className="text-[#A7B8D9] hover:text-rose-400"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {canEdit && (
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    placeholder="Add keyword tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTag.trim()) return;
                      patchRecord(active.id, { tags: [...active.tags, newTag.trim()] });
                      setNewTag("");
                    }}
                    className={secondaryBtnClass}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </Card>

          {/* Thumbnail & Checklist */}
          <div className="space-y-5">
            <Card className="p-5 space-y-3">
              <h3 className="font-heading text-base font-semibold text-white">Thumbnail</h3>
              {active.thumbnailDataUrl ? (
                <img
                  src={active.thumbnailDataUrl}
                  alt="YouTube Thumbnail"
                  className="aspect-video w-full rounded-xl object-cover border border-[#A7B8D9]/20"
                />
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#A7B8D9]/25 bg-[#080B18] text-xs text-[#A7B8D9]">
                  <ImageIcon className="mb-1.5 h-6 w-6 text-[#2769E8]" />
                  <span>{active.thumbnailName || "1280 × 720 Thumbnail"}</span>
                </div>
              )}
              {canEdit && (
                <label className={secondaryBtnClass + " w-full cursor-pointer justify-center text-xs"}>
                  <ImageIcon className="h-4 w-4" />
                  Upload Thumbnail Preview
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleThumbnailPick(active.id, f);
                    }}
                  />
                </label>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="font-heading text-base font-semibold text-white">
                Publishing Checklist ({active.checklist.filter((c) => c.done).length}/
                {active.checklist.length})
              </h3>
              <div className="space-y-2">
                {active.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() =>
                      patchRecord(active.id, {
                        checklist: active.checklist.map((c) =>
                          c.id === item.id ? { ...c, done: !c.done } : c
                        ),
                      })
                    }
                    className="flex w-full items-start gap-2.5 rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-2.5 text-left text-xs"
                  >
                    {item.done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#A7B8D9]" />
                    )}
                    <span className={item.done ? "line-through text-[#A7B8D9]/60" : "text-slate-100"}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
              {canEdit && (
                <div className="flex gap-2 pt-1">
                  <input
                    className={inputClass}
                    placeholder="Add checklist item..."
                    value={newCheckItem}
                    onChange={(e) => setNewCheckItem(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCheckItem.trim()) return;
                      patchRecord(active.id, {
                        checklist: [
                          ...active.checklist,
                          { id: uid("chk"), label: newCheckItem.trim(), done: false },
                        ],
                      });
                      setNewCheckItem("");
                    }}
                    className={secondaryBtnClass}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
