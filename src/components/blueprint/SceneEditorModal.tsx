"use client";

import React, { useState } from "react";
import { Upload } from "lucide-react";
import {
  BlueprintScene,
  ProductionMethod,
  TaskStatus,
} from "@/types/blueprint";
import { ApprovalStatus } from "@/types/studio";
import {
  Modal,
  inputClass,
  labelClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { PillNav } from "@/components/reactbits";

const METHODS: ProductionMethod[] = [
  "Blender 3D",
  "AI image generation",
  "AI video generation",
  "Stock footage",
  "Motion graphics",
  "Manual compositing",
];

const TASK_STATUSES: TaskStatus[] = ["Not Started", "In Progress", "Review", "Approved"];
const APPROVALS: ApprovalStatus[] = ["Draft", "In Review", "Approved", "Needs Revision"];

type SceneTab =
  | "overview"
  | "narration"
  | "visual"
  | "ai"
  | "blender"
  | "sound"
  | "editing"
  | "files";

export function SceneEditorModal({
  scene,
  partTitle,
  open,
  onClose,
  onChange,
  canEdit,
}: {
  scene: BlueprintScene | null;
  partTitle: string;
  open: boolean;
  onClose: () => void;
  onChange: (updated: BlueprintScene) => void;
  canEdit: boolean;
}) {
  const [tab, setTab] = useState<SceneTab>("overview");

  if (!scene) return null;

  const patch = (partial: Partial<BlueprintScene>) => {
    if (!canEdit) return;
    onChange({ ...scene, ...partial });
  };

  const handleAudioUpload = (file: File) => {
    if (!canEdit) return;
    const reader = new FileReader();
    reader.onload = () => {
      patch({
        voiceover: {
          ...scene.voiceover,
          audioFileName: file.name,
          audioDataUrl: typeof reader.result === "string" ? reader.result : undefined,
        },
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Scene ${scene.sceneNumber}: ${scene.title} (${partTitle})`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-5">
        <div className="overflow-x-auto pb-1">
          <PillNav
            activeKey={tab}
            onSelect={(k) => setTab(k as SceneTab)}
            items={[
              { key: "overview", label: "Overview" },
              { key: "narration", label: "Narration" },
              { key: "visual", label: "Visual Direction" },
              { key: "ai", label: "AI Generation" },
              { key: "blender", label: "Blender Production" },
              { key: "sound", label: "Sound Design" },
              { key: "editing", label: "Editing" },
              { key: "files", label: "Files & References" },
            ]}
          />
        </div>

        {/* 1. OVERVIEW */}
        {tab === "overview" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Scene Title</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Production Method</label>
              <select
                className={inputClass}
                disabled={!canEdit}
                value={scene.productionMethod}
                onChange={(e) =>
                  patch({ productionMethod: e.target.value as ProductionMethod })
                }
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Start Timestamp</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.startTimestamp}
                onChange={(e) => patch({ startTimestamp: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>End Timestamp</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.endTimestamp}
                onChange={(e) => patch({ endTimestamp: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Duration (Seconds)</label>
              <input
                type="number"
                min={1}
                className={inputClass}
                disabled={!canEdit}
                value={scene.durationSeconds}
                onChange={(e) => patch({ durationSeconds: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Production Status</label>
              <select
                className={inputClass}
                disabled={!canEdit}
                value={scene.productionStatus}
                onChange={(e) => patch({ productionStatus: e.target.value as TaskStatus })}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Assigned Team Member</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.assignedMember}
                onChange={(e) => patch({ assignedMember: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Due Date</label>
              <input
                type="date"
                className={inputClass}
                disabled={!canEdit}
                value={scene.dueDate}
                onChange={(e) => patch({ dueDate: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* 2. NARRATION & VOICEOVER */}
        {tab === "narration" && (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Exact Narration Text</label>
              <textarea
                rows={3}
                disabled={!canEdit}
                className={inputClass + " min-h-[84px]"}
                value={scene.exactNarration}
                onChange={(e) =>
                  patch({
                    exactNarration: e.target.value,
                    voiceover: { ...scene.voiceover, narrationText: e.target.value },
                  })
                }
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Voice Identity</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.voiceIdentity}
                  onChange={(e) =>
                    patch({ voiceover: { ...scene.voiceover, voiceIdentity: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Language</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.language}
                  onChange={(e) =>
                    patch({ voiceover: { ...scene.voiceover, language: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Emotion</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.emotion}
                  onChange={(e) =>
                    patch({ voiceover: { ...scene.voiceover, emotion: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Speaking Speed</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.speakingSpeed}
                  onChange={(e) =>
                    patch({ voiceover: { ...scene.voiceover, speakingSpeed: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>AI Voice Tool</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.aiVoiceTool}
                  onChange={(e) =>
                    patch({ voiceover: { ...scene.voiceover, aiVoiceTool: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Audio Duration</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.audioDuration}
                  onChange={(e) =>
                    patch({ voiceover: { ...scene.voiceover, audioDuration: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Retake Status</label>
                <select
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.retakeStatus}
                  onChange={(e) =>
                    patch({
                      voiceover: {
                        ...scene.voiceover,
                        retakeStatus: e.target.value as "None" | "Retake Needed" | "Retake Done",
                      },
                    })
                  }
                >
                  <option value="None">None</option>
                  <option value="Retake Needed">Retake Needed</option>
                  <option value="Retake Done">Retake Done</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Final Approval</label>
                <select
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.finalApproval}
                  onChange={(e) =>
                    patch({
                      voiceover: {
                        ...scene.voiceover,
                        finalApproval: e.target.value as ApprovalStatus,
                      },
                    })
                  }
                >
                  {APPROVALS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Pause Instructions</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.pauseInstructions}
                  onChange={(e) =>
                    patch({
                      voiceover: { ...scene.voiceover, pauseInstructions: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Pronunciation Notes</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.voiceover.pronunciationNotes}
                  onChange={(e) =>
                    patch({
                      voiceover: { ...scene.voiceover, pronunciationNotes: e.target.value },
                    })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className={labelClass}>Generated Audio Upload & Playback</label>
              <div className="flex flex-wrap items-center gap-3">
                {canEdit && (
                  <label className={secondaryBtnClass + " cursor-pointer text-xs"}>
                    <Upload className="h-3.5 w-3.5" />
                    {scene.voiceover.audioFileName || "Upload Audio (.wav / .mp3)"}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAudioUpload(f);
                      }}
                    />
                  </label>
                )}
                {scene.voiceover.audioDataUrl && (
                  <audio controls src={scene.voiceover.audioDataUrl} className="h-10 flex-1 min-w-[200px]" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. VISUAL DIRECTION */}
        {tab === "visual" && (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Visual Description</label>
              <textarea
                rows={2}
                disabled={!canEdit}
                className={inputClass + " min-h-[72px]"}
                value={scene.visualDescription}
                onChange={(e) => patch({ visualDescription: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Shot Type</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.shotType}
                  onChange={(e) => patch({ shotType: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Camera Angle</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.cameraAngle}
                  onChange={(e) => patch({ cameraAngle: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Camera Movement</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.cameraMovement}
                  onChange={(e) => patch({ cameraMovement: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Environment</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.environment}
                  onChange={(e) => patch({ environment: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Objects & 3D Models</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.objects3D}
                  onChange={(e) => patch({ objects3D: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Lighting Direction</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.lightingDirection}
                  onChange={(e) => patch({ lightingDirection: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Animation Description</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.animationDescription}
                  onChange={(e) => patch({ animationDescription: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Text & Graphics on Screen</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.textGraphicsOnScreen}
                  onChange={(e) => patch({ textGraphicsOnScreen: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Transition</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.transition}
                  onChange={(e) => patch({ transition: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {/* 4. AI GENERATION */}
        {tab === "ai" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>AI Tool</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.aiTool}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, aiTool: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Purpose</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.purpose}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, purpose: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Generation Status</label>
                <select
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.generationStatus}
                  onChange={(e) =>
                    patch({
                      aiPlan: {
                        ...scene.aiPlan,
                        generationStatus: e.target.value as TaskStatus,
                      },
                    })
                  }
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Image Prompt</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[68px]"}
                  value={scene.aiPlan.imagePrompt}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, imagePrompt: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Image Negative Prompt</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[68px]"}
                  value={scene.aiPlan.imageNegativePrompt}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, imageNegativePrompt: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Video Prompt</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[68px]"}
                  value={scene.aiPlan.videoPrompt}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, videoPrompt: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Video Negative Prompt</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[68px]"}
                  value={scene.aiPlan.videoNegativePrompt}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, videoNegativePrompt: e.target.value } })
                  }
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className={labelClass}>Aspect Ratio</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.aspectRatio}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, aspectRatio: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Duration</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.duration}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, duration: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Resolution</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.resolution}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, resolution: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Approval</label>
                <select
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.approvalStatus}
                  onChange={(e) =>
                    patch({
                      aiPlan: {
                        ...scene.aiPlan,
                        approvalStatus: e.target.value as ApprovalStatus,
                      },
                    })
                  }
                >
                  {APPROVALS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Style</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.style}
                  onChange={(e) =>
                    patch({ aiPlan: { ...scene.aiPlan, style: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Character / Object Consistency</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.aiPlan.consistencyInstructions}
                  onChange={(e) =>
                    patch({
                      aiPlan: { ...scene.aiPlan, consistencyInstructions: e.target.value },
                    })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* 5. BLENDER PRODUCTION */}
        {tab === "blender" && (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-5">
              {(
                [
                  ["modelingStatus", "Modeling"],
                  ["materialsStatus", "Materials"],
                  ["animationStatus", "Animation"],
                  ["lightingStatus", "Lighting"],
                  ["renderingStatus", "Rendering"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className={labelClass}>{label}</label>
                  <select
                    className={inputClass + " text-xs"}
                    disabled={!canEdit}
                    value={scene.blender[field]}
                    onChange={(e) =>
                      patch({
                        blender: { ...scene.blender, [field]: e.target.value as TaskStatus },
                      })
                    }
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Blender Project File</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.blender.projectFile}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, projectFile: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Blender Version</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.blender.blenderVersion}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, blenderVersion: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Scene Collection</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.blender.sceneCollection}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, sceneCollection: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>3D Objects</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.blender.objects3D}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, objects3D: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Materials & Textures</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.blender.materials}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, materials: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Camera & Lighting Setup</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.blender.cameraSetup}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, cameraSetup: e.target.value } })
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Animation & Simulation Requirements</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[68px]"}
                  value={scene.blender.simulationRequirements}
                  onChange={(e) =>
                    patch({
                      blender: { ...scene.blender, simulationRequirements: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Render Settings & Technical Notes</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  className={inputClass + " min-h-[68px]"}
                  value={scene.blender.renderSettings}
                  onChange={(e) =>
                    patch({ blender: { ...scene.blender, renderSettings: e.target.value } })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* 6. SOUND DESIGN */}
        {tab === "sound" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Background Music</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.soundDesign.backgroundMusic}
                onChange={(e) =>
                  patch({
                    soundDesign: { ...scene.soundDesign, backgroundMusic: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Sound Effects (SFX)</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.soundDesign.soundEffects}
                onChange={(e) =>
                  patch({
                    soundDesign: { ...scene.soundDesign, soundEffects: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Ambient Audio</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.soundDesign.ambientAudio}
                onChange={(e) =>
                  patch({
                    soundDesign: { ...scene.soundDesign, ambientAudio: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Impact & Transition Sounds</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.soundDesign.impactSounds}
                onChange={(e) =>
                  patch({
                    soundDesign: { ...scene.soundDesign, impactSounds: e.target.value },
                  })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Audio Mixing Notes</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.soundDesign.audioMixingNotes}
                onChange={(e) =>
                  patch({
                    soundDesign: { ...scene.soundDesign, audioMixingNotes: e.target.value },
                  })
                }
              />
            </div>
          </div>
        )}

        {/* 7. EDITING */}
        {tab === "editing" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Transition</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.transition}
                  onChange={(e) => patch({ transition: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Text & Graphics on Screen</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={scene.textGraphicsOnScreen}
                  onChange={(e) => patch({ textGraphicsOnScreen: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Scene Editing & Compositing Notes</label>
              <textarea
                rows={3}
                disabled={!canEdit}
                className={inputClass + " min-h-[84px]"}
                value={scene.editingSceneNotes}
                onChange={(e) => patch({ editingSceneNotes: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* 8. FILES & REFERENCES */}
        {tab === "files" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Reference Files / URLs</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.referenceFiles}
                onChange={(e) => patch({ referenceFiles: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>AI Input Reference</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.aiPlan.inputReference}
                onChange={(e) =>
                  patch({ aiPlan: { ...scene.aiPlan, inputReference: e.target.value } })
                }
              />
            </div>
            <div>
              <label className={labelClass}>AI Output File</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.aiPlan.outputFile}
                onChange={(e) =>
                  patch({ aiPlan: { ...scene.aiPlan, outputFile: e.target.value } })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Blender Render Output</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={scene.blender.renderOutput}
                onChange={(e) =>
                  patch({ blender: { ...scene.blender, renderOutput: e.target.value } })
                }
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
