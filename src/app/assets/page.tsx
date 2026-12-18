"use client";

import React, { useMemo, useState } from "react";
import { FolderOpen, Plus, Search, Trash2, Upload } from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  EmptyState,
  LocalOnlyBanner,
  Modal,
  PageHeader,
  SampleBadge,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { AssetCategory, StudioAsset } from "@/types/studio";

const CATEGORIES: AssetCategory[] = [
  "Blender File",
  "Render Output",
  "Texture & Model",
  "Reference Image",
  "Voiceover",
  "Sound Effect",
  "Music",
  "Thumbnail",
  "Final Video",
];

export default function AssetsPage() {
  const { state, updateState, canEdit } = useStudio();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    category: "Blender File" as AssetCategory,
    version: "v1.0",
    projectId: state.projects[0]?.id ?? "",
    tagsText: "",
    fileSize: "0 MB",
    notes: "",
    previewUrl: undefined as string | undefined,
    mimeType: undefined as string | undefined,
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return state.assets.filter((a) => {
      const matchQ =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q));
      const matchCat = categoryFilter === "ALL" || a.category === categoryFilter;
      return matchQ && matchCat;
    });
  }, [state.assets, search, categoryFilter]);

  const handleFilePick = (file: File) => {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    const isSmallPreview =
      file.size < 2 * 1024 * 1024 &&
      (file.type.startsWith("image/") || file.type.startsWith("audio/"));

    if (isSmallPreview) {
      const reader = new FileReader();
      reader.onload = () => {
        setForm((prev) => ({
          ...prev,
          name: prev.name || file.name,
          fileSize: `${sizeMb} MB`,
          mimeType: file.type,
          previewUrl: typeof reader.result === "string" ? reader.result : undefined,
        }));
      };
      reader.readAsDataURL(file);
    } else {
      setForm((prev) => ({
        ...prev,
        name: prev.name || file.name,
        fileSize: `${sizeMb} MB`,
        mimeType: file.type,
      }));
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !canEdit) return;
    const created: StudioAsset = {
      id: uid("asset"),
      name: form.name.trim(),
      category: form.category,
      version: form.version,
      projectId: form.projectId,
      tags: form.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      fileSize: form.fileSize,
      mimeType: form.mimeType,
      previewUrl: form.previewUrl,
      uploadDate: new Date().toISOString().slice(0, 10),
      notes: form.notes,
    };
    updateState(
      (prev) => ({ ...prev, assets: [created, ...prev.assets] }),
      { action: `Added asset "${created.name}"`, module: "Assets & Files", target: created.category }
    );
    setModalOpen(false);
    setForm({
      name: "",
      category: "Blender File",
      version: "v1.0",
      projectId: state.projects[0]?.id ?? "",
      tagsText: "",
      fileSize: "0 MB",
      notes: "",
      previewUrl: undefined,
      mimeType: undefined,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Assets & Files"
        subtitle="Central library for Blender files, renders, textures, voiceovers, SFX, music, thumbnails & exports."
        actions={
          canEdit && (
            <button onClick={() => setModalOpen(true)} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              Register Asset
            </button>
          )
        }
      />

      <LocalOnlyBanner
        feature="Central File Library"
        detail="Stores file metadata, tags, versions, and small local previews in browser storage. Large binary storage will connect to private Supabase Storage in Phase 6."
      />

      <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#A7B8D9]/60" />
          <input
            className={inputClass + " pl-9"}
            placeholder="Search by filename or tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={inputClass + " sm:w-52"}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="ALL">All Categories (9)</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="No assets found"
          description="Register your Blender files, renders, thumbnails, and audio assets."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((asset) => {
            const proj = state.projects.find((p) => p.id === asset.projectId);
            return (
              <Card key={asset.id} className="p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <Badge variant="blue">{asset.category}</Badge>
                    <div className="flex items-center gap-1.5">
                      {asset.isSample && <SampleBadge />}
                      <Badge variant="default">{asset.version}</Badge>
                    </div>
                  </div>

                  {asset.previewUrl && asset.mimeType?.startsWith("image/") && (
                    <img
                      src={asset.previewUrl}
                      alt={asset.name}
                      className="h-32 w-full rounded-xl object-cover border border-[#A7B8D9]/15"
                    />
                  )}

                  <div>
                    <h3 className="font-heading text-sm font-semibold text-white break-all">
                      {asset.name}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#A7B8D9]">
                      {asset.fileSize} · {asset.uploadDate}
                      {proj ? ` · ${proj.episodeId}` : ""}
                    </div>
                  </div>

                  {asset.notes && <p className="text-xs text-[#A7B8D9]">{asset.notes}</p>}

                  {asset.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {asset.tags.map((tag, i) => (
                        <span
                          key={i}
                          className="rounded-md bg-[#080B18] px-2 py-0.5 text-[11px] text-[#7FB0FF]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {canEdit && (
                  <div className="flex justify-end border-t border-[#A7B8D9]/12 pt-2.5">
                    <button
                      onClick={() =>
                        updateState(
                          (prev) => ({
                            ...prev,
                            assets: prev.assets.filter((a) => a.id !== asset.id),
                          }),
                          { action: `Removed asset "${asset.name}"`, module: "Assets & Files", target: asset.name }
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Studio Asset">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className={labelClass}>Pick Local File (optional metadata & preview)</label>
            <label className={secondaryBtnClass + " w-full cursor-pointer justify-center"}>
              <Upload className="h-4 w-4" />
              Select File from Device
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFilePick(f);
                }}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>File Name</label>
              <input
                required
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select
                className={inputClass}
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as AssetCategory })
                }
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Version</label>
              <input
                className={inputClass}
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Linked Project</label>
              <select
                className={inputClass}
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              >
                <option value="">None</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.episodeId} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Tags (comma-separated)</label>
            <input
              className={inputClass}
              placeholder="earth, blender, scene-1"
              value={form.tagsText}
              onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Notes</label>
            <input
              className={inputClass}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              Save Asset
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
