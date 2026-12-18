"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Download,
  Upload,
  CheckCircle2,
  SlidersHorizontal,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Mic,
  Eye,
  PlaySquare,
  BookOpen,
  Sparkles,
  Copy,
} from "lucide-react";
import {
  BlueprintScene,
  BlueprintStory,
  StoryPart,
} from "@/types/blueprint";
import { VideoFormat } from "@/types/studio";
import {
  EMPTY_BLUEPRINT_TEMPLATE,
  createEmptyBlueprint,
  createEmptyScene,
} from "@/data/blueprintSample";
import {
  exportBlueprintToMarkdown,
  parseBlueprintMarkdown,
} from "@/lib/blueprintMarkdown";
import { useStudio } from "@/context/StudioContext";
import {
  Badge,
  Card,
  Modal,
  PageHeader,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { BorderGlow, SpecularButton } from "@/components/reactbits";
import { SceneEditorModal } from "./SceneEditorModal";

const STORAGE_KEY = "bps_blueprints_v2";

function formatYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function BlueprintWorkspace() {
  const {
    state,
    hydrated,
    suggestNextSlotDate,
    createCompletedStoryToCalendar,
    isStoryCompleted,
    canEdit,
  } = useStudio();

  const [blueprints, setBlueprints] = useState<BlueprintStory[]>([EMPTY_BLUEPRINT_TEMPLATE]);
  const [bpHydrated, setBpHydrated] = useState(false);
  const [selectedBpId, setSelectedBpId] = useState<string>(EMPTY_BLUEPRINT_TEMPLATE.id);

  const [editingSceneRef, setEditingSceneRef] = useState<{
    partId: string;
    sceneId: string;
  } | null>(null);

  // Markdown Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [rawMd, setRawMd] = useState("");
  const [parsedPreview, setParsedPreview] = useState<BlueprintStory | null>(null);

  // Calendar Preview Modal (Mark Story Complete -> Green Open Slots)
  const [calPreviewOpen, setCalPreviewOpen] = useState(false);
  const [previewMonth, setPreviewMonth] = useState<Date>(() => new Date(2026, 11, 1));
  const [selectedDate, setSelectedDate] = useState("2026-12-18");
  const [scheduledToast, setScheduledToast] = useState<string | null>(null);

  // AI Story Generator Modal
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiFormat, setAiFormat] = useState<VideoFormat>("Long-form");
  const [aiLoading, setAiLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopyText = async (key: string, value: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as BlueprintStory[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setBlueprints(parsed);
            setSelectedBpId(parsed[0].id);
          }
        } else {
          const fresh = [createEmptyBlueprint("BP-001", "Short")];
          setBlueprints(fresh);
          setSelectedBpId(fresh[0].id);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        }
      } catch {
        // ignore storage errors
      } finally {
        setBpHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!bpHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(blueprints));
    } catch {
      // ignore quota errors
    }
  }, [blueprints, bpHydrated]);

  const activeBp = useMemo(
    () => blueprints.find((b) => b.id === selectedBpId) ?? blueprints[0],
    [blueprints, selectedBpId]
  );

  const patchBp = (partial: Partial<BlueprintStory>) => {
    if (!canEdit || !activeBp) return;
    const today = new Date().toISOString().slice(0, 10);
    setBlueprints((prev) =>
      prev.map((b) =>
        b.id === activeBp.id ? { ...b, ...partial, updatedAt: today } : b
      )
    );
  };

  // Calendar Preview helpers
  const previewCells = useMemo(() => {
    const year = previewMonth.getFullYear();
    const month = previewMonth.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ dateStr: formatYMD(d), dayNum: d.getDate(), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ dateStr: formatYMD(dt), dayNum: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - startOffset - daysInMonth + 1;
      const dt = new Date(year, month + 1, nextDay);
      cells.push({ dateStr: formatYMD(dt), dayNum: dt.getDate(), inMonth: false });
    }
    return cells;
  }, [previewMonth]);

  const suggestedSlotDates = useMemo(() => {
    const set = new Set<string>();
    const activeStories = state.stories.filter((s) => !isStoryCompleted(s.id));
    // Shorts -> Mon(1), Wed(3), Fri(5); Long -> Sun(0), Tue(2), Thu(4), Sat(6) (never Mon/Wed/Fri)
    const preferredDays = activeBp.format === "Short" ? [1, 3, 5] : [0, 2, 4, 6];
    const limit = activeBp.format === "Short" ? 3 : 1;

    const getWeekKey = (d: Date) => {
      const start = new Date(d);
      start.setDate(d.getDate() - d.getDay());
      return formatYMD(start);
    };
    const todayStr = formatYMD(new Date(2026, 11, 18));

    for (const cell of previewCells) {
      if (!cell.inMonth || cell.dateStr < todayStr) continue;
      const [y, m, d] = cell.dateStr.split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      if (!preferredDays.includes(dt.getDay())) continue;

      const wk = getWeekKey(dt);
      const sameInWeek = activeStories.filter((s) => {
        if (s.format !== activeBp.format || !s.uploadDate) return false;
        const [sy, sm, sd] = s.uploadDate.split("-").map(Number);
        return getWeekKey(new Date(sy, sm - 1, sd)) === wk;
      });

      if (sameInWeek.length < limit && !sameInWeek.some((s) => s.uploadDate === cell.dateStr)) {
        set.add(cell.dateStr);
      }
    }
    set.add(selectedDate);
    return set;
  }, [previewCells, state.stories, isStoryCompleted, activeBp.format, selectedDate]);

  const openMarkCompleteCalendar = () => {
    const next = suggestNextSlotDate(activeBp.format);
    setSelectedDate(next);
    const [y, m] = next.split("-").map(Number);
    if (y && m) setPreviewMonth(new Date(y, m - 1, 1));
    setCalPreviewOpen(true);
  };

  const confirmScheduleToCalendar = () => {
    const { date } = createCompletedStoryToCalendar({
      title: activeBp.title,
      format: activeBp.format,
      notes: activeBp.script.fullNarration || activeBp.shortDescription || activeBp.fullConcept,
      scheduledDate: selectedDate,
    });
    patchBp({ overallStatus: "Ready" });
    setCalPreviewOpen(false);
    setScheduledToast(`"${activeBp.title}" scheduled on ${date} (${activeBp.format})!`);
    setTimeout(() => setScheduledToast(null), 4500);
  };

  const updatePart = (partId: string, partial: Partial<StoryPart>) => {
    patchBp({
      parts: activeBp.parts.map((p) => (p.id === partId ? { ...p, ...partial } : p)),
    });
  };

  const addSceneToPart = (partId: string) => {
    const part = activeBp.parts.find((p) => p.id === partId);
    if (!part) return;
    const nextNum = part.scenes.length + 1;
    const sc = createEmptyScene(partId, nextNum);
    updatePart(partId, { scenes: [...part.scenes, sc] });
    setEditingSceneRef({ partId, sceneId: sc.id });
  };

  const updateSceneInPart = (partId: string, updated: BlueprintScene) => {
    const part = activeBp.parts.find((p) => p.id === partId);
    if (!part) return;
    updatePart(partId, {
      scenes: part.scenes.map((s) => (s.id === updated.id ? updated : s)),
    });
  };

  const editingPart = editingSceneRef
    ? activeBp.parts.find((p) => p.id === editingSceneRef.partId)
    : null;
  const editingScene =
    editingPart && editingSceneRef
      ? editingPart.scenes.find((s) => s.id === editingSceneRef.sceneId) ?? null
      : null;

  const handleGenerateWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || !canEdit) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, format: aiFormat }),
      });
      const data = await res.json();
      if (data?.ok && data.story) {
        const gen = data.story;
        const partId = activeBp.parts[0]?.id ?? `part-${Date.now()}`;
        const newScenes: BlueprintScene[] = (gen.scenes || []).map(
          (
            sc: {
              title: string;
              durationSeconds: number;
              narration: string;
              visualDescription: string;
              cameraMovement: string;
              productionMethod: BlueprintScene["productionMethod"];
              aiPrompt: string;
            },
            idx: number
          ) => ({
            ...createEmptyScene(partId, idx + 1),
            title: sc.title,
            durationSeconds: sc.durationSeconds || 40,
            exactNarration: sc.narration,
            visualDescription: sc.visualDescription,
            cameraMovement: sc.cameraMovement || "Slow Push-in",
            productionMethod: sc.productionMethod || "Blender 3D",
            aiPlan: {
              ...createEmptyScene(partId, idx + 1).aiPlan,
              imagePrompt: sc.aiPrompt || "",
            },
          })
        );

        patchBp({
          title: gen.title,
          format: gen.format,
          category: gen.category,
          shortDescription: gen.concept,
          fullConcept: gen.concept,
          script: {
            ...activeBp.script,
            hook: gen.hook,
            fullNarration: gen.fullNarration,
          },
          parts: [
            {
              ...(activeBp.parts[0] ?? {
                id: partId,
                partNumber: 1,
                title: "Part 1 — Generated Story",
                description: gen.concept,
                narrativePurpose: "AI Generated",
                startTimestamp: "00:00",
                endTimestamp: "05:00",
                targetDuration: "5m",
                narration: gen.fullNarration,
                visualSummary: "",
                status: "In Progress",
                assignedPerson: "Yuvraj",
                productionNotes: "",
              }),
              scenes: newScenes,
            },
          ],
          publishing: {
            ...activeBp.publishing,
            videoTitle: gen.youtubeTitle,
            alternativeTitles: gen.alternativeTitles,
            description: gen.youtubeDescription,
            tags: gen.tags,
            hashtags: gen.hashtags,
            thumbnailPrompt: gen.thumbnailPrompt,
          },
        });
        setAiModalOpen(false);
        setAiPrompt("");
      }
    } finally {
      setAiLoading(false);
    }
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!hydrated || !bpHydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-[var(--bg-card)]" />
        <div className="h-48 rounded-[20px] bg-[var(--bg-card)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="New Story"
        subtitle="Top: Story Concept · Left: Full Narration · Right: Visuals & Scenes · Bottom: YouTube Details."
        actions={
          <>
            {canEdit && (
              <button
                onClick={() => {
                  setAiFormat(activeBp.format);
                  setAiModalOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#3924A5] to-[#2769E8] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-[#3924A5]/30 transition hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                AI Story Writer
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => {
                  const code = `BP-${String(blueprints.length + 1).padStart(3, "0")}`;
                  const created = createEmptyBlueprint(code, "Short");
                  setBlueprints((prev) => [created, ...prev]);
                  setSelectedBpId(created.id);
                }}
                className={secondaryBtnClass}
              >
                <Plus className="h-4 w-4" />
                New Story
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => {
                  setParsedPreview(null);
                  setImportOpen(true);
                }}
                className={secondaryBtnClass}
              >
                <Upload className="h-4 w-4" />
                Import MD
              </button>
            )}
          </>
        }
      />

      {scheduledToast && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-[#16A34A]/40 bg-[#16A34A]/10 px-4 py-3 text-xs font-semibold text-[#16A34A] dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {scheduledToast}
          </span>
          <Link href="/" className="underline">
            View on Dashboard Calendar →
          </Link>
        </div>
      )}

      {/* Story Switcher + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {blueprints.map((bp) => (
            <button
              key={bp.id}
              onClick={() => setSelectedBpId(bp.id)}
              className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition ${
                bp.id === activeBp.id
                  ? "border-[#2769E8] bg-[#2769E8] text-white"
                  : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="font-mono mr-1.5">{bp.code}</span>
              {bp.title}
            </button>
          ))}
        </div>

        <button
          onClick={() =>
            downloadFile(
              exportBlueprintToMarkdown(activeBp),
              `${activeBp.code}_story.md`,
              "text/markdown"
            )
          }
          className={secondaryBtnClass + " min-h-[38px] px-3 text-xs"}
        >
          <Download className="h-3.5 w-3.5" /> Export .md
        </button>
      </div>

      {/* 3-Step Guided Flow Indicator */}
      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {[
          ["1. Story & Narration", "Concept + Hinglish script"],
          ["2. Visuals & Scenes", "3D scenes + 8-tab editor"],
          ["3. YouTube & Schedule", "Title, tags + Mark Complete"],
        ].map(([stepTitle, stepSub], i) => (
          <div
            key={stepTitle}
            className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-2.5"
          >
            <div className="font-heading font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2563EB]/15 font-mono text-[10px] font-bold text-[#2563EB] dark:text-[#93C5FD]">
                {i + 1}
              </span>
              <span className="truncate">{stepTitle.replace(/^\d+\.\s*/, "")}</span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)] hidden sm:block">
              {stepSub}
            </div>
          </div>
        ))}
      </div>

      {/* 1. SABSE UPAR: STORY KYA HAI (Story Concept & Overview) */}
      <BorderGlow>
        <Card className="p-5 sm:p-6 border-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#2769E8]" />
              <span className="font-heading text-sm font-bold uppercase tracking-wider text-[#2769E8] dark:text-[#93C5FD]">
                Story Kya Hai (Story Concept)
              </span>
              <Badge variant="blue">{activeBp.code}</Badge>
            </div>

            <div className="flex items-center gap-2">
              <select
                className={inputClass + " min-h-[36px] py-1 text-xs w-auto"}
                disabled={!canEdit}
                value={activeBp.format}
                onChange={(e) => patchBp({ format: e.target.value as VideoFormat })}
              >
                <option value="Short">Short Video</option>
                <option value="Long-form">Long Video</option>
              </select>
              <span className="text-xs text-[var(--text-muted)] font-mono">
                {activeBp.language} · {activeBp.targetDuration}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Story Title</label>
              <input
                className={inputClass + " font-heading font-semibold"}
                disabled={!canEdit}
                value={activeBp.title}
                onChange={(e) => patchBp({ title: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Category & Target Audience</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={`${activeBp.category} — ${activeBp.targetAudience}`}
                onChange={(e) => patchBp({ category: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Story Concept / Summary (Is video mein kya hoga?)</label>
            <textarea
              rows={2}
              disabled={!canEdit}
              className={inputClass + " min-h-[72px]"}
              placeholder="Write the core story concept..."
              value={activeBp.fullConcept || activeBp.shortDescription}
              onChange={(e) =>
                patchBp({ fullConcept: e.target.value, shortDescription: e.target.value })
              }
            />
          </div>
        </Card>
      </BorderGlow>

      {/* 2. SPLIT WORKSPACE: EK TARAF PURA NARRATION | EK TARAF VISUAL KYA-KYA AAYEGA */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: PURA NARRATION */}
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-[#2769E8]" />
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Pura Narration (Full Script)
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="font-mono text-[var(--text-muted)]">
                {activeBp.script.fullNarration.trim()
                  ? activeBp.script.fullNarration.trim().split(/\s+/).length
                  : 0}{" "}
                words · ~
                {Math.max(
                  1,
                  Math.round(
                    (activeBp.script.fullNarration.trim().split(/\s+/).length || 0) / 130
                  )
                )}{" "}
                min
              </span>
              <span className="text-[#16A34A] dark:text-emerald-400 font-medium">
                ● Autosaved
              </span>
            </div>
          </div>

          <div>
            <label className={labelClass}>Hook (Opening Line)</label>
            <textarea
              rows={2}
              disabled={!canEdit}
              className={inputClass + " min-h-[64px]"}
              value={activeBp.script.hook}
              onChange={(e) =>
                patchBp({ script: { ...activeBp.script, hook: e.target.value } })
              }
            />
          </div>

          <div>
            <label className={labelClass}>Full Narration Script (Hinglish / Hindi / English)</label>
            <textarea
              rows={14}
              disabled={!canEdit}
              className={inputClass + " min-h-[340px] leading-relaxed"}
              placeholder="Write the complete spoken narration here..."
              value={activeBp.script.fullNarration}
              onChange={(e) =>
                patchBp({ script: { ...activeBp.script, fullNarration: e.target.value } })
              }
            />
          </div>
        </Card>

        {/* RIGHT: VISUAL KYA-KYA AAYEGA */}
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#3924A5] dark:text-[#BEB2FF]" />
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Visual Kya-Kya Aayega (Scenes & 3D)
              </h2>
            </div>
            {canEdit && activeBp.parts[0] && (
              <button
                onClick={() => addSceneToPart(activeBp.parts[0].id)}
                className={secondaryBtnClass + " min-h-[36px] px-3 text-xs"}
              >
                <Plus className="h-3.5 w-3.5" /> Add Scene
              </button>
            )}
          </div>

          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {activeBp.parts.map((part) => (
              <div key={part.id} className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[#2769E8] dark:text-[#93C5FD]">
                    Part {part.partNumber}: {part.title}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => addSceneToPart(part.id)}
                      className="text-[11px] font-semibold text-[#2769E8] hover:underline"
                    >
                      + Scene
                    </button>
                  )}
                </div>

                {part.scenes.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2769E8] font-mono text-xs font-bold text-white">
                          {sc.sceneNumber}
                        </span>
                        <span className="font-heading text-sm font-bold text-[var(--text-primary)]">
                          {sc.title}
                        </span>
                      </div>
                      <Badge variant="indigo">{sc.productionMethod}</Badge>
                    </div>

                    <div>
                      <label className={labelClass}>Visual Kya Aayega</label>
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        className={inputClass + " min-h-[58px] text-xs"}
                        placeholder="Describe what the viewer sees (3D Earth, camera pan, text HUD)..."
                        value={sc.visualDescription}
                        onChange={(e) =>
                          updateSceneInPart(part.id, {
                            ...sc,
                            visualDescription: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="font-mono">
                        {sc.startTimestamp}–{sc.endTimestamp} ({sc.durationSeconds}s)
                      </span>
                      <button
                        onClick={() => setEditingSceneRef({ partId: part.id, sceneId: sc.id })}
                        className="inline-flex items-center gap-1 font-semibold text-[#2769E8] dark:text-[#93C5FD] hover:underline"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        8-Tab Scene Editor (AI / Blender / Sound)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 3. USKE NICHE: YOUTUBE PUBLISHING DETAILS (Title, Description, Tags & Related) */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-3">
          <div className="flex items-center gap-2">
            <PlaySquare className="h-5 w-5 text-[#DC2626]" />
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              YouTube Details (Title, Description, Tags & Thumbnail)
            </h2>
          </div>
          <Badge variant="blue">{activeBp.publishing.publishingStatus}</Badge>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>YouTube Video Title</label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {activeBp.publishing.videoTitle.length} / 100
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText("yt-title", activeBp.publishing.videoTitle)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === "yt-title" ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>
              <input
                className={inputClass}
                disabled={!canEdit}
                placeholder="Enter clickable YouTube title..."
                value={activeBp.publishing.videoTitle}
                onChange={(e) =>
                  patchBp({
                    publishing: { ...activeBp.publishing, videoTitle: e.target.value },
                  })
                }
              />
            </div>

            <div>
              <label className={labelClass}>Alternative Titles</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                placeholder="Backup title options for A/B testing..."
                value={activeBp.publishing.alternativeTitles}
                onChange={(e) =>
                  patchBp({
                    publishing: { ...activeBp.publishing, alternativeTitles: e.target.value },
                  })
                }
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>YouTube Description</label>
                <button
                  type="button"
                  onClick={() => handleCopyText("yt-desc", activeBp.publishing.description)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === "yt-desc" ? "Copied!" : "Copy"}
                </button>
              </div>
              <textarea
                rows={5}
                disabled={!canEdit}
                className={inputClass + " min-h-[120px]"}
                placeholder="Full YouTube description with chapters and links..."
                value={activeBp.publishing.description}
                onChange={(e) =>
                  patchBp({
                    publishing: { ...activeBp.publishing, description: e.target.value },
                  })
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={labelClass + " mb-0"}>YouTube Tags (Comma-separated)</label>
                  <button
                    type="button"
                    onClick={() => handleCopyText("yt-tags", activeBp.publishing.tags)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === "yt-tags" ? "Copied!" : "Copy"}
                  </button>
                </div>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  placeholder="what if, 3d animation, blender, hinglish"
                  value={activeBp.publishing.tags}
                  onChange={(e) =>
                    patchBp({
                      publishing: { ...activeBp.publishing, tags: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Hashtags</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  placeholder="#beyondpixels #3danimation #hinglish"
                  value={activeBp.publishing.hashtags}
                  onChange={(e) =>
                    patchBp({
                      publishing: { ...activeBp.publishing, hashtags: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Playlist</label>
                <input
                  className={inputClass}
                  disabled={!canEdit}
                  value={activeBp.publishing.playlist}
                  onChange={(e) =>
                    patchBp({
                      publishing: { ...activeBp.publishing, playlist: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Publishing Status & URL</label>
                <div className="flex gap-2">
                  <select
                    className={inputClass + " w-32"}
                    disabled={!canEdit}
                    value={activeBp.publishing.publishingStatus}
                    onChange={(e) =>
                      patchBp({
                        publishing: {
                          ...activeBp.publishing,
                          publishingStatus: e.target.value as BlueprintStory["publishing"]["publishingStatus"],
                        },
                      })
                    }
                  >
                    <option value="Draft">Draft</option>
                    <option value="Ready">Ready</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Published">Published</option>
                  </select>
                  <input
                    className={inputClass}
                    disabled={!canEdit}
                    placeholder="https://youtu.be/..."
                    value={activeBp.publishing.youtubeUrl}
                    onChange={(e) =>
                      patchBp({
                        publishing: { ...activeBp.publishing, youtubeUrl: e.target.value },
                      })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Thumbnail & AI Prompt */}
          <div className="space-y-3 lg:col-span-4">
            <label className={labelClass}>Thumbnail Preview</label>
            {activeBp.publishing.thumbnailDataUrl ? (
              <img
                src={activeBp.publishing.thumbnailDataUrl}
                alt="YouTube Thumbnail"
                className="aspect-video w-full rounded-xl object-cover border border-[var(--border-card)]"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
                <ImageIcon className="mb-1.5 h-6 w-6 text-[#2769E8]" />
                <span>{activeBp.publishing.thumbnailName || "1280 × 720 Thumbnail"}</span>
              </div>
            )}
            {canEdit && (
              <label className={secondaryBtnClass + " w-full cursor-pointer text-xs"}>
                <ImageIcon className="h-4 w-4" />
                Upload Thumbnail
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      patchBp({
                        publishing: {
                          ...activeBp.publishing,
                          thumbnailName: f.name,
                          thumbnailDataUrl:
                            typeof reader.result === "string" ? reader.result : undefined,
                        },
                      });
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            )}
            <div>
              <label className={labelClass}>Thumbnail AI Prompt</label>
              <textarea
                rows={3}
                disabled={!canEdit}
                className={inputClass + " min-h-[80px] text-xs"}
                value={activeBp.publishing.thumbnailPrompt}
                onChange={(e) =>
                  patchBp({
                    publishing: { ...activeBp.publishing, thumbnailPrompt: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Bottom Action: Mark Story Complete */}
      {canEdit && (
        <div className="flex items-center justify-end pt-2">
          <SpecularButton onClick={openMarkCompleteCalendar}>
            <CalendarDays className="h-4 w-4" />
            Mark Story Complete
          </SpecularButton>
        </div>
      )}

      {/* 8-Tab Scene Editor Modal */}
      <SceneEditorModal
        scene={editingScene}
        partTitle={editingPart?.title ?? ""}
        open={Boolean(editingScene)}
        onClose={() => setEditingSceneRef(null)}
        onChange={(updated) => {
          if (editingSceneRef) updateSceneInPart(editingSceneRef.partId, updated);
        }}
        canEdit={canEdit}
      />

      {/* Markdown Import & Preview Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Markdown Story (ChatGPT / .md)"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {!parsedPreview ? (
            <>
              <p className="text-xs text-[var(--text-muted)]">
                Paste a Markdown story created in ChatGPT or an exported `.md` file.
              </p>
              <textarea
                rows={10}
                className={inputClass + " min-h-[220px] font-mono text-xs"}
                placeholder={"# Title\n## Story Overview\n- **Format:** Long-form\n### Part 1: Hook\n#### Scene 1: Opening\n- **Narration:** ..."}
                value={rawMd}
                onChange={(e) => setRawMd(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setImportOpen(false)} className={secondaryBtnClass}>
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (!rawMd.trim()) return;
                    const code = `BP-${String(blueprints.length + 1).padStart(3, "0")}`;
                    setParsedPreview(parseBlueprintMarkdown(rawMd, code));
                  }}
                  className={primaryBtnClass}
                >
                  Parse & Preview
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#16A34A]/35 bg-[#16A34A]/10 p-3 text-xs text-[#16A34A] dark:text-emerald-300">
                Parsed <strong>{parsedPreview.parts.length} Part(s)</strong> and{" "}
                <strong>
                  {parsedPreview.parts.reduce((a, p) => a + p.scenes.length, 0)} Scene(s)
                </strong>
                .
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Parsed Title</label>
                  <input
                    className={inputClass}
                    value={parsedPreview.title}
                    onChange={(e) =>
                      setParsedPreview({ ...parsedPreview, title: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Format</label>
                  <select
                    className={inputClass}
                    value={parsedPreview.format}
                    onChange={(e) =>
                      setParsedPreview({
                        ...parsedPreview,
                        format: e.target.value as VideoFormat,
                      })
                    }
                  >
                    <option value="Long-form">Long Video</option>
                    <option value="Short">Short Video</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setParsedPreview(null)}
                  className={secondaryBtnClass}
                >
                  Back
                </button>
                <button
                  onClick={() => {
                    setBlueprints((prev) => [parsedPreview, ...prev]);
                    setSelectedBpId(parsedPreview.id);
                    setImportOpen(false);
                    setRawMd("");
                    setParsedPreview(null);
                  }}
                  className={primaryBtnClass}
                >
                  Save Imported Story
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* AI Story Generator Modal */}
      <Modal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        title="AI Story Writer — Auto-Fill Complete Story"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleGenerateWithAI} className="space-y-4">
          <p className="text-xs text-[var(--text-muted)]">
            Apna topic ya idea likho — AI automatically upar Story Concept, left mein Pura Narration,
            right mein Visual Scenes, aur niche YouTube Title, Description & Tags fill kar dega.
          </p>

          <div>
            <label className={labelClass}>Video Format</label>
            <select
              className={inputClass}
              value={aiFormat}
              onChange={(e) => setAiFormat(e.target.value as VideoFormat)}
            >
              <option value="Long-form">Long Video</option>
              <option value="Short">Short Video</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>What should this story be about?</label>
            <textarea
              required
              rows={4}
              className={inputClass + " min-h-[110px]"}
              placeholder="e.g. What If a Black Hole Entered Our Solar System? Hinglish cinematic 3D video..."
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              className={secondaryBtnClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={aiLoading} className={primaryBtnClass}>
              <Sparkles className="h-4 w-4" />
              {aiLoading ? "Generating..." : "Generate & Auto-Fill"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Calendar Preview Modal (Mark Story Complete -> Green Open Slots) */}
      <Modal
        open={calPreviewOpen}
        onClose={() => setCalPreviewOpen(false)}
        title="Schedule Preview — Confirm Calendar Date"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#16A34A]/35 bg-[#16A34A]/10 p-3.5 text-xs space-y-1">
            <div className="font-semibold text-[var(--text-primary)]">
              Is tareek ko schedule ho raha hai:{" "}
              <span className="font-mono text-sm font-bold text-[#16A34A] dark:text-emerald-300">
                {selectedDate}
              </span>
            </div>
            <div className="text-[var(--text-muted)]">
              {activeBp.format === "Short"
                ? "Short Videos are suggested on Mon / Wed / Fri (Green)."
                : "Long Videos are suggested on Sun / Tue / Thu / Sat (Green) — never Mon/Wed/Fri."}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                const d = new Date(previewMonth);
                d.setMonth(d.getMonth() - 1);
                setPreviewMonth(d);
              }}
              className={secondaryBtnClass + " min-h-[36px] px-3"}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="font-heading text-sm font-bold text-[var(--text-primary)]">
              {previewMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <button
              type="button"
              onClick={() => {
                const d = new Date(previewMonth);
                d.setMonth(d.getMonth() + 1);
                setPreviewMonth(d);
              }}
              className={secondaryBtnClass + " min-h-[36px] px-3"}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                className="pb-1 text-center text-[10px] font-semibold uppercase text-[var(--text-muted)]"
              >
                {d.slice(0, 2)}
              </div>
            ))}
            {previewCells.map((cell) => {
              const isSelected = cell.dateStr === selectedDate;
              const isSuggestedSlot = suggestedSlotDates.has(cell.dateStr);
              const existing = state.stories.filter((s) => s.uploadDate === cell.dateStr);
              const hasLong = existing.some(
                (s) => !isStoryCompleted(s.id) && s.format === "Long-form"
              );
              const hasShort = existing.some(
                (s) => !isStoryCompleted(s.id) && s.format === "Short"
              );

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`min-h-[54px] sm:min-h-[68px] rounded-xl border p-1 sm:p-1.5 text-left transition ${
                    isSelected
                      ? "border-[#16A34A] bg-[#16A34A] text-white ring-2 ring-[#16A34A]/40 shadow-md shadow-[#16A34A]/25"
                      : isSuggestedSlot
                      ? "border-[#16A34A]/60 bg-[#16A34A]/18 text-[#16A34A] dark:text-emerald-300 hover:bg-[#16A34A]/30"
                      : hasLong
                      ? "border-[#7C3AED] bg-[#7C3AED]/85 text-white"
                      : hasShort
                      ? "border-orange-500 bg-orange-500/85 text-white"
                      : cell.inMonth
                      ? "border-[var(--border-card)] bg-[var(--bg-elevated)] hover:border-[#16A34A]/50"
                      : "border-transparent opacity-35"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                    <span>{cell.dayNum}</span>
                    {isSelected ? (
                      <span className="hidden sm:inline rounded bg-white/25 px-1 text-[9px] uppercase text-white">
                        New
                      </span>
                    ) : isSuggestedSlot ? (
                      <span className="hidden sm:inline rounded bg-[#16A34A]/20 px-1 text-[9px] uppercase">
                        Open
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {isSelected && (
                      <div className="truncate rounded bg-white/20 px-1 py-0.5 text-[9px] font-semibold text-white">
                        {activeBp.title}
                      </div>
                    )}
                    {existing.slice(0, 1).map((ex) => (
                      <div key={ex.id} className="truncate text-[9px] opacity-85">
                        {ex.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-card)]">
            <button
              type="button"
              onClick={() => setCalPreviewOpen(false)}
              className={secondaryBtnClass}
            >
              Cancel
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextDate = suggestNextSlotDate(activeBp.format, selectedDate);
                  setSelectedDate(nextDate);
                  const [ny, nm] = nextDate.split("-").map(Number);
                  if (ny && nm) setPreviewMonth(new Date(ny, nm - 1, 1));
                }}
                className={secondaryBtnClass}
              >
                Next Open Date →
              </button>
              <button
                type="button"
                onClick={confirmScheduleToCalendar}
                className={primaryBtnClass}
              >
                <CheckCircle2 className="h-4 w-4" />
                Keep & Schedule ({selectedDate})
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
