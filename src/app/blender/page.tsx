"use client";

import React, { useState } from "react";
import { Box, Plus, Trash2, Image as ImageIcon } from "lucide-react";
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
import { BlenderProject } from "@/types/studio";

export default function BlenderPage() {
  const { state, updateState, canEdit } = useStudio();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BlenderProject | null>(null);
  const [scenesText, setScenesText] = useState("");
  const [form, setForm] = useState({
    projectName: "",
    episodeId: "BP-002",
    storyId: state.stories[0]?.id ?? "",
    blenderVersion: "Blender 4.2 LTS",
    renderEngine: "Cycles" as BlenderProject["renderEngine"],
    samples: 128,
    resolution: "1920 × 1080",
    frameRate: 30,
    fileLocation: "D:/Studio/",
    uploadedFileName: "",
    productionNotes: "",
  });

  const openNew = () => {
    setEditing(null);
    setForm({
      projectName: "",
      episodeId: "BP-002",
      storyId: state.stories[0]?.id ?? "",
      blenderVersion: "Blender 4.2 LTS",
      renderEngine: "Cycles",
      samples: 128,
      resolution: "1920 × 1080",
      frameRate: 30,
      fileLocation: "D:/Studio/",
      uploadedFileName: "",
      productionNotes: "",
    });
    setScenesText("");
    setModalOpen(true);
  };

  const openEdit = (bl: BlenderProject) => {
    setEditing(bl);
    setForm({
      projectName: bl.projectName,
      episodeId: bl.episodeId,
      storyId: bl.storyId,
      blenderVersion: bl.blenderVersion,
      renderEngine: bl.renderEngine,
      samples: bl.samples,
      resolution: bl.resolution,
      frameRate: bl.frameRate,
      fileLocation: bl.fileLocation,
      uploadedFileName: bl.uploadedFileName ?? "",
      productionNotes: bl.productionNotes,
    });
    setScenesText(bl.sceneList.join("\n"));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectName.trim() || !canEdit) return;
    const sceneList = scenesText.split("\n").map((s) => s.trim()).filter(Boolean);
    if (editing) {
      updateState(
        (prev) => ({
          ...prev,
          blenderProjects: prev.blenderProjects.map((b) =>
            b.id === editing.id
              ? { ...b, ...form, sceneList, updatedAt: new Date().toISOString(), isSample: false }
              : b
          ),
        }),
        { action: `Updated Blender project "${form.projectName}"`, module: "Blender Projects", target: form.episodeId }
      );
    } else {
      const created: BlenderProject = {
        id: uid("bl"),
        ...form,
        sceneList,
        renderVersions: [],
        updatedAt: new Date().toISOString(),
      };
      updateState(
        (prev) => ({ ...prev, blenderProjects: [created, ...prev.blenderProjects] }),
        { action: `Created Blender project "${form.projectName}"`, module: "Blender Projects", target: form.episodeId }
      );
    }
    setModalOpen(false);
  };

  const handlePreviewUpload = (blId: string, file: File) => {
    if (!canEdit) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : undefined;
      updateState(
        (prev) => ({
          ...prev,
          blenderProjects: prev.blenderProjects.map((b) =>
            b.id === blId
              ? {
                  ...b,
                  renderVersions: [
                    {
                      id: uid("rv"),
                      version: `v0${b.renderVersions.length + 1}_preview`,
                      date: new Date().toISOString().slice(0, 10),
                      notes: file.name,
                      previewDataUrl: dataUrl,
                    },
                    ...b.renderVersions,
                  ],
                }
              : b
          ),
        }),
        { action: `Added render preview "${file.name}"`, module: "Blender Projects", target: blId }
      );
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Blender Projects"
        subtitle="Manage 3D scene lists, render engines, resolutions, frame rates, and render previews."
        actions={
          canEdit && (
            <button onClick={openNew} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              New Blender Project
            </button>
          )
        }
      />

      <LocalOnlyBanner
        feature="Blender Project Files"
        detail="File paths and preview thumbnails are stored locally in browser storage. Direct cloud .blend storage will use Supabase Storage in Phase 6."
      />

      {state.blenderProjects.length === 0 ? (
        <EmptyState
          icon={<Box className="h-6 w-6" />}
          title="No Blender projects yet"
          description="Track your .blend scenes, Cycles/EEVEE settings, and render versions here."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {state.blenderProjects.map((bl) => (
            <Card key={bl.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="blue">{bl.episodeId}</Badge>
                    <Badge variant="indigo">{bl.blenderVersion}</Badge>
                    {bl.isSample && <SampleBadge />}
                  </div>
                  <h3 className="mt-2 font-heading text-lg font-bold text-white">
                    {bl.projectName}
                  </h3>
                </div>
                <button
                  onClick={() => openEdit(bl)}
                  className={secondaryBtnClass + " min-h-[38px] px-3 text-xs"}
                >
                  Edit
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#080B18]/80 p-3 text-xs">
                <div>
                  <div className="text-[#A7B8D9]">Engine</div>
                  <div className="font-semibold text-white">
                    {bl.renderEngine} ({bl.samples}s)
                  </div>
                </div>
                <div>
                  <div className="text-[#A7B8D9]">Resolution</div>
                  <div className="font-semibold text-white">{bl.resolution}</div>
                </div>
                <div>
                  <div className="text-[#A7B8D9]">Frame Rate</div>
                  <div className="font-semibold text-white">{bl.frameRate} FPS</div>
                </div>
              </div>

              <div>
                <div className={labelClass}>Scene Files ({bl.sceneList.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {bl.sceneList.map((sc, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-[#A7B8D9]/15 bg-[#080B18] px-2.5 py-1 text-xs text-slate-200"
                    >
                      {sc}
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-xs text-[#A7B8D9]">
                <span className="font-semibold text-slate-200">Location:</span> {bl.fileLocation}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={labelClass + " mb-0"}>
                    Render Versions ({bl.renderVersions.length})
                  </span>
                  {canEdit && (
                    <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-medium text-[#7FB0FF] hover:underline">
                      <ImageIcon className="h-3.5 w-3.5" /> Add Preview Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handlePreviewUpload(bl.id, f);
                        }}
                      />
                    </label>
                  )}
                </div>
                <div className="space-y-2">
                  {bl.renderVersions.map((rv) => (
                    <div
                      key={rv.id}
                      className="flex items-center gap-3 rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-2.5 text-xs"
                    >
                      {rv.previewDataUrl && (
                        <img
                          src={rv.previewDataUrl}
                          alt={rv.version}
                          className="h-12 w-20 rounded-lg object-cover border border-[#A7B8D9]/20"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-white">
                          {rv.version} · <span className="text-[#A7B8D9] font-normal">{rv.date}</span>
                        </div>
                        <div className="text-[#A7B8D9] truncate">{rv.notes}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {bl.productionNotes && (
                <p className="text-xs text-[#A7B8D9] border-t border-[#A7B8D9]/12 pt-3">
                  {bl.productionNotes}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Blender Project" : "New Blender Project"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Project Name</label>
              <input
                required
                className={inputClass}
                value={form.projectName}
                onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Episode ID</label>
              <input
                required
                className={inputClass}
                value={form.episodeId}
                onChange={(e) => setForm({ ...form, episodeId: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Blender Version</label>
              <input
                className={inputClass}
                value={form.blenderVersion}
                onChange={(e) => setForm({ ...form, blenderVersion: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Render Engine</label>
              <select
                className={inputClass}
                value={form.renderEngine}
                onChange={(e) =>
                  setForm({
                    ...form,
                    renderEngine: e.target.value as BlenderProject["renderEngine"],
                  })
                }
              >
                <option value="Cycles">Cycles</option>
                <option value="EEVEE">EEVEE</option>
                <option value="Workbench">Workbench</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Resolution</label>
              <input
                className={inputClass}
                value={form.resolution}
                onChange={(e) => setForm({ ...form, resolution: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Frame Rate (FPS)</label>
              <input
                type="number"
                className={inputClass}
                value={form.frameRate}
                onChange={(e) => setForm({ ...form, frameRate: Number(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>File Location</label>
            <input
              className={inputClass}
              value={form.fileLocation}
              onChange={(e) => setForm({ ...form, fileLocation: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Scene List (one .blend per line)</label>
            <textarea
              rows={3}
              className={inputClass + " min-h-[84px]"}
              value={scenesText}
              onChange={(e) => setScenesText(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Production Notes</label>
            <textarea
              rows={2}
              className={inputClass + " min-h-[68px]"}
              value={form.productionNotes}
              onChange={(e) => setForm({ ...form, productionNotes: e.target.value })}
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            {editing && canEdit ? (
              <button
                type="button"
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    blenderProjects: prev.blenderProjects.filter((b) => b.id !== editing.id),
                  }));
                  setModalOpen(false);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-sm text-rose-300"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
                Cancel
              </button>
              {canEdit && (
                <button type="submit" className={primaryBtnClass}>
                  Save Project
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
