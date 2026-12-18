"use client";

import React, { useState } from "react";
import { Mic, Plus, Trash2, Upload } from "lucide-react";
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
import { ApprovalStatus, VoiceoverRecord } from "@/types/studio";

export default function VoiceoverPage() {
  const { state, updateState, canEdit } = useStudio();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VoiceoverRecord | null>(null);
  const [form, setForm] = useState<Omit<VoiceoverRecord, "id" | "updatedAt">>({
    storyId: state.stories[0]?.id ?? "",
    sceneNumber: 1,
    voiceProfile: "Indian Male AI — Deep Cinematic",
    narrationText: "",
    audioFileName: "",
    audioDataUrl: undefined,
    version: "v1",
    languageNotes: "",
    durationSeconds: 45,
    approvalStatus: "Draft",
  });

  const openNew = () => {
    setEditing(null);
    setForm({
      storyId: state.stories[0]?.id ?? "",
      sceneNumber: 1,
      voiceProfile: "Indian Male AI — Deep Cinematic",
      narrationText: "",
      audioFileName: "",
      audioDataUrl: undefined,
      version: "v1",
      languageNotes: "",
      durationSeconds: 45,
      approvalStatus: "Draft",
    });
    setModalOpen(true);
  };

  const openEdit = (vo: VoiceoverRecord) => {
    setEditing(vo);
    setForm({
      storyId: vo.storyId,
      sceneNumber: vo.sceneNumber,
      voiceProfile: vo.voiceProfile,
      narrationText: vo.narrationText,
      audioFileName: vo.audioFileName ?? "",
      audioDataUrl: vo.audioDataUrl,
      version: vo.version,
      languageNotes: vo.languageNotes,
      durationSeconds: vo.durationSeconds,
      approvalStatus: vo.approvalStatus,
    });
    setModalOpen(true);
  };

  const handleAudioPick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        audioFileName: file.name,
        audioDataUrl: typeof reader.result === "string" ? reader.result : undefined,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.narrationText.trim() || !canEdit) return;
    if (editing) {
      updateState(
        (prev) => ({
          ...prev,
          voiceovers: prev.voiceovers.map((v) =>
            v.id === editing.id
              ? { ...v, ...form, updatedAt: new Date().toISOString(), isSample: false }
              : v
          ),
        }),
        { action: `Updated voiceover Scene ${form.sceneNumber}`, module: "Voiceover Library", target: form.voiceProfile }
      );
    } else {
      const created: VoiceoverRecord = {
        id: uid("vo"),
        ...form,
        updatedAt: new Date().toISOString(),
      };
      updateState(
        (prev) => ({ ...prev, voiceovers: [created, ...prev.voiceovers] }),
        { action: `Added voiceover Scene ${form.sceneNumber}`, module: "Voiceover Library", target: form.voiceProfile }
      );
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Voiceover Library"
        subtitle="Indian Male AI voice profiles, Hinglish pronunciation notes, scene audio & approvals."
        actions={
          canEdit && (
            <button onClick={openNew} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              Add Voiceover
            </button>
          )
        }
      />

      <LocalOnlyBanner
        feature="Audio Previews"
        detail="You can attach local .wav/.mp3 files for instant browser playback. Permanent audio hosting will use Supabase Storage in Phase 6."
      />

      {state.voiceovers.length === 0 ? (
        <EmptyState
          icon={<Mic className="h-6 w-6" />}
          title="No voiceover records yet"
          description="Track AI voice takes, pronunciation guides, and scene approvals."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {state.voiceovers.map((vo) => {
            const story = state.stories.find((s) => s.id === vo.storyId);
            return (
              <Card key={vo.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="blue">
                      {story ? story.code : "Story"} · Scene {vo.sceneNumber}
                    </Badge>
                    <Badge variant={vo.approvalStatus === "Approved" ? "green" : "amber"}>
                      {vo.approvalStatus}
                    </Badge>
                    <Badge variant="indigo">{vo.version}</Badge>
                    {vo.isSample && <SampleBadge />}
                  </div>
                  <span className="text-xs text-[#A7B8D9]">{vo.durationSeconds}s</span>
                </div>

                <div className="text-xs font-semibold text-[#7FB0FF]">{vo.voiceProfile}</div>
                <p className="rounded-xl bg-[#080B18]/80 p-3 text-sm text-slate-100 leading-relaxed">
                  &ldquo;{vo.narrationText}&rdquo;
                </p>

                {vo.languageNotes && (
                  <p className="text-xs text-[#A7B8D9]">
                    <strong className="text-slate-200">Pronunciation:</strong> {vo.languageNotes}
                  </p>
                )}

                {vo.audioDataUrl ? (
                  <audio controls src={vo.audioDataUrl} className="w-full h-10" />
                ) : (
                  <div className="text-xs text-[#A7B8D9]/70">
                    File: {vo.audioFileName || "No audio attached"}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => openEdit(vo)}
                    className={secondaryBtnClass + " min-h-[38px] px-3 text-xs"}
                  >
                    Edit Take
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Voiceover Take" : "Add Voiceover Take"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Story</label>
              <select
                className={inputClass}
                value={form.storyId}
                onChange={(e) => setForm({ ...form, storyId: e.target.value })}
              >
                {state.stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Scene Number</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.sceneNumber}
                onChange={(e) => setForm({ ...form, sceneNumber: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Voice Profile</label>
              <input
                className={inputClass}
                value={form.voiceProfile}
                onChange={(e) => setForm({ ...form, voiceProfile: e.target.value })}
              />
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
              <label className={labelClass}>Duration (sec)</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                value={form.durationSeconds}
                onChange={(e) => setForm({ ...form, durationSeconds: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Approval Status</label>
              <select
                className={inputClass}
                value={form.approvalStatus}
                onChange={(e) =>
                  setForm({ ...form, approvalStatus: e.target.value as ApprovalStatus })
                }
              >
                <option value="Draft">Draft</option>
                <option value="In Review">In Review</option>
                <option value="Approved">Approved</option>
                <option value="Needs Revision">Needs Revision</option>
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Narration Text (Hinglish)</label>
            <textarea
              required
              rows={3}
              className={inputClass + " min-h-[84px]"}
              value={form.narrationText}
              onChange={(e) => setForm({ ...form, narrationText: e.target.value })}
            />
          </div>

          <div>
            <label className={labelClass}>Language & Pronunciation Notes</label>
            <input
              className={inputClass}
              value={form.languageNotes}
              onChange={(e) => setForm({ ...form, languageNotes: e.target.value })}
            />
          </div>

          <div>
            <label className={labelClass}>Attach Local Audio File (.wav / .mp3)</label>
            <label className={secondaryBtnClass + " w-full cursor-pointer justify-center"}>
              <Upload className="h-4 w-4" />
              {form.audioFileName || "Choose audio file"}
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAudioPick(f);
                }}
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing && canEdit ? (
              <button
                type="button"
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    voiceovers: prev.voiceovers.filter((v) => v.id !== editing.id),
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
                  Save Take
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
