"use client";

import React, { useState } from "react";
import {
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Clapperboard,
  ShieldCheck,
} from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  SampleBadge,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import {
  ContentPillar,
  ProductionProject,
  ProductionStage,
  VideoFormat,
} from "@/types/studio";

const STAGES: ProductionStage[] = [
  "Pre-production",
  "Asset creation",
  "Animation",
  "Rendering",
  "Editing",
  "Sound design",
  "Final review",
  "Complete",
];

export default function ProductionPage() {
  const { state, updateState, canEdit } = useStudio();
  const [selectedId, setSelectedId] = useState<string>(
    state.projects[0]?.id ?? ""
  );
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("2026-12-26");
  const [approvalNote, setApprovalNote] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const [newProj, setNewProj] = useState({
    episodeId: `BP-${String(state.projects.length + 1).padStart(3, "0")}`,
    title: "",
    storyId: state.stories[0]?.id ?? "",
    format: "Long-form" as VideoFormat,
    pillar: "What If?" as ContentPillar,
    dueDate: "2026-12-30",
  });

  const activeProj = state.projects.find((p) => p.id === selectedId) ?? state.projects[0] ?? null;
  const linkedStory = activeProj
    ? state.stories.find((s) => s.id === activeProj.storyId)
    : null;

  const updateProject = (id: string, patch: Partial<ProductionProject>, logAction?: string) => {
    if (!canEdit) return;
    updateState(
      (prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
        ),
      }),
      logAction
        ? { action: logAction, module: "Production Studio", target: activeProj?.episodeId ?? id }
        : undefined
    );
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProj.title.trim() || !canEdit) return;
    const created: ProductionProject = {
      id: uid("proj"),
      episodeId: newProj.episodeId,
      title: newProj.title,
      storyId: newProj.storyId,
      format: newProj.format,
      pillar: newProj.pillar,
      stage: "Pre-production",
      dueDate: newProj.dueDate,
      tasks: [],
      notes: "",
      linkedAssetIds: [],
      approvalHistory: [],
      updatedAt: new Date().toISOString(),
    };
    updateState(
      (prev) => ({ ...prev, projects: [created, ...prev.projects] }),
      { action: `Created production project ${created.episodeId}`, module: "Production Studio", target: created.title }
    );
    setSelectedId(created.id);
    setCreateOpen(false);
  };

  const addTask = (proj: ProductionProject) => {
    if (!newTaskTitle.trim() || !canEdit) return;
    const task = {
      id: uid("task"),
      title: newTaskTitle.trim(),
      assignee: state.settings.ownerName,
      dueDate: newTaskDue,
      completed: false,
    };
    updateProject(proj.id, { tasks: [...proj.tasks, task] }, `Added task "${task.title}"`);
    setNewTaskTitle("");
  };

  const toggleTask = (proj: ProductionProject, taskId: string) => {
    if (!canEdit) return;
    updateProject(proj.id, {
      tasks: proj.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
    });
  };

  const logApproval = (proj: ProductionProject, status: "Approved" | "Changes Requested") => {
    if (!canEdit) return;
    const entry = {
      id: uid("app"),
      stage: proj.stage,
      reviewer: `${state.settings.ownerName} (${state.settings.activeRole})`,
      status,
      note: approvalNote.trim() || `${status} at ${proj.stage}`,
      date: new Date().toISOString().slice(0, 10),
    };
    updateProject(
      proj.id,
      { approvalHistory: [entry, ...proj.approvalHistory] },
      `${status} stage "${proj.stage}"`
    );
    setApprovalNote("");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Production Studio"
        subtitle="Track projects across 8 production stages, tasks, scene progress, files, and approvals."
        actions={
          canEdit && (
            <button onClick={() => setCreateOpen(true)} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              New Project
            </button>
          )
        }
      />

      {/* Project Selector Pills */}
      {state.projects.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {state.projects.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`min-h-[42px] shrink-0 rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                activeProj?.id === p.id
                  ? "border-[#2769E8] bg-[#162038] text-white"
                  : "border-[#A7B8D9]/15 bg-[#10172A] text-[#A7B8D9]"
              }`}
            >
              <span className="font-bold text-[#7FB0FF]">{p.episodeId}</span> · {p.title}
            </button>
          ))}
        </div>
      )}

      {!activeProj ? (
        <EmptyState
          icon={<Clapperboard className="h-6 w-6" />}
          title="No production projects yet"
          description="Create a production project linked to your story to track all 8 stages."
        />
      ) : (
        <div className="space-y-5">
          {/* Stage Pipeline Bar */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="blue">{activeProj.episodeId}</Badge>
                  <Badge variant="indigo">{activeProj.format}</Badge>
                  {activeProj.isSample && <SampleBadge />}
                </div>
                <h2 className="mt-1.5 font-heading text-xl font-bold text-white">
                  {activeProj.title}
                </h2>
              </div>
              <div className="text-xs text-[#A7B8D9]">Due: {activeProj.dueDate}</div>
            </div>

            <div>
              <div className="mb-2 text-xs font-medium text-[#A7B8D9]">
                Production Stage (tap to move stage)
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                {STAGES.map((st, idx) => {
                  const currentIdx = STAGES.indexOf(activeProj.stage);
                  const isCurrent = st === activeProj.stage;
                  const isPast = idx < currentIdx;
                  return (
                    <button
                      key={st}
                      disabled={!canEdit}
                      onClick={() =>
                        updateProject(
                          activeProj.id,
                          { stage: st, isSample: false },
                          `Moved ${activeProj.episodeId} to ${st}`
                        )
                      }
                      className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                        isCurrent
                          ? "border-[#2769E8] bg-gradient-to-r from-[#3924A5] to-[#2769E8] text-white"
                          : isPast
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                          : "border-[#A7B8D9]/15 bg-[#080B18] text-[#A7B8D9] hover:border-[#2769E8]/50"
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Tasks Checklist */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-base font-semibold text-white">
                  Assigned Tasks ({activeProj.tasks.filter((t) => t.completed).length}/
                  {activeProj.tasks.length})
                </h3>
              </div>

              <div className="space-y-2">
                {activeProj.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-3"
                  >
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleTask(activeProj, task.id)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-[#A7B8D9]" />
                      )}
                      <div>
                        <div
                          className={`text-sm ${
                            task.completed ? "line-through text-[#A7B8D9]/60" : "text-white"
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-[11px] text-[#A7B8D9]">
                          {task.assignee} · Due {task.dueDate}
                        </div>
                      </div>
                    </button>
                    {canEdit && (
                      <button
                        onClick={() =>
                          updateProject(activeProj.id, {
                            tasks: activeProj.tasks.filter((t) => t.id !== task.id),
                          })
                        }
                        className="text-[#A7B8D9]/60 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {canEdit && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    className={inputClass + " flex-1"}
                    placeholder="New task title..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                  <input
                    type="date"
                    className={inputClass + " sm:w-36"}
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                  />
                  <button onClick={() => addTask(activeProj)} className={secondaryBtnClass}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </Card>

            {/* Scene Progress + Notes + Approvals */}
            <div className="space-y-5">
              <Card className="p-5 space-y-3">
                <h3 className="font-heading text-base font-semibold text-white">
                  Scene Progress {linkedStory ? `(${linkedStory.code})` : ""}
                </h3>
                {!linkedStory ? (
                  <p className="text-xs text-[#A7B8D9]">No story linked to this project.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {linkedStory.scenes.map((sc) => (
                      <div
                        key={sc.id}
                        className="rounded-xl border border-[#A7B8D9]/15 bg-[#080B18] p-2.5 text-xs"
                      >
                        <div className="font-semibold text-white">Scene {sc.sceneNumber}</div>
                        <div className="mt-1 text-[11px] text-[#7FB0FF]">{sc.status}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-heading text-base font-semibold text-white">
                  Production Notes
                </h3>
                <textarea
                  rows={3}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[84px]"}
                  value={activeProj.notes}
                  onChange={(e) => updateProject(activeProj.id, { notes: e.target.value })}
                />
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-heading text-base font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Approval History
                </h3>
                {canEdit && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      className={inputClass + " flex-1"}
                      placeholder="Approval note..."
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                    />
                    <button
                      onClick={() => logApproval(activeProj, "Approved")}
                      className={primaryBtnClass + " px-3 text-xs"}
                    >
                      Approve Stage
                    </button>
                  </div>
                )}
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {activeProj.approvalHistory.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {app.stage} — {app.status}
                        </span>
                        <span className="text-[#A7B8D9]">{app.date}</span>
                      </div>
                      <p className="mt-0.5 text-[#A7B8D9]">{app.note}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Production Project">
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Episode ID</label>
              <input
                required
                className={inputClass}
                value={newProj.episodeId}
                onChange={(e) => setNewProj({ ...newProj, episodeId: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Due Date</label>
              <input
                type="date"
                className={inputClass}
                value={newProj.dueDate}
                onChange={(e) => setNewProj({ ...newProj, dueDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Project Title</label>
            <input
              required
              className={inputClass}
              value={newProj.title}
              onChange={(e) => setNewProj({ ...newProj, title: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Linked Story</label>
              <select
                className={inputClass}
                value={newProj.storyId}
                onChange={(e) => setNewProj({ ...newProj, storyId: e.target.value })}
              >
                {state.stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Format</label>
              <select
                className={inputClass}
                value={newProj.format}
                onChange={(e) =>
                  setNewProj({ ...newProj, format: e.target.value as VideoFormat })
                }
              >
                <option value="Long-form">Long-form</option>
                <option value="Short">Short</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
