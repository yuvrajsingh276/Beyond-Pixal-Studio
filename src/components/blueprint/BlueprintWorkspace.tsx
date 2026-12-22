"use client";
import {CastField,CastProvider} from "@/components/cast/Gallery";
import {NewStory} from "@/components/cast/NewStory";

import { StudioImage } from "@/components/StudioImage";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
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
  Film,
  Smartphone,
  MicOff,
  Trash2,
} from "lucide-react";
import {
  BlueprintScene,
  BlueprintStory,
  StoryPart,
} from "@/types/blueprint";
import { VideoFormat } from "@/types/studio";
import { FORMAT_COLOR_THEMES, getFormatTheme } from "@/lib/formatColors";
import {
  EMPTY_BLUEPRINT_TEMPLATE,
  createEmptyScene,
} from "@/data/blueprintSample";
import { parseBlueprintMarkdown } from "@/lib/blueprintMarkdown";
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
import { StoryTools } from "./StoryTools";
import {displayDate} from "@/lib/displayDate";
import { newDraft } from "@/lib/studioPreferences";
import { MediaUpload } from "@/components/MediaUpload";
import { SceneEditorModal } from "./SceneEditorModal";
import { findStoryForBlueprint, readBlueprints, writeBlueprints } from "@/lib/blueprintStorage";
import { edited, pending, acknowledge, reconcile, saveRows, chooseDraft, hasBlueprintContent } from "@/lib/draftSync";
import { shiftCalendarMonth } from "@/lib/scheduling";
import { preferredChannelSlot } from "@/lib/productionInsights";

function formatYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}


export function BlueprintWorkspace() {
  const { isAdmin, adminViewFilter, currentUser, hydrated } = useStudio();
  const owner = isAdmin ? adminViewFilter : currentUser;
  if (!hydrated) return null;
  if (owner === "ALL" || owner === "Yuvraj") {
    return <Card className="p-6">
      <h1 className="text-xl font-bold">New Story</h1>
      <p className="mt-2">Choose a YouTube channel in the navigation menu to start a story.</p>
    </Card>;
  }
  return <CastProvider key={owner} owner={owner}><ChannelEditor channelOwner={owner} /></CastProvider>;
}

function ChannelEditor({ channelOwner }: { channelOwner: string }) {
  const [section, setSection] = useState("Concept");
  const [channelLabel, setChannelLabel] = useState(channelOwner === "Advit" ? "YouTube 2" : "YouTube 1");
  useEffect(() => {
    try {
      const labels = JSON.parse(localStorage.getItem("bps_yt_channel_labels_v1") || "{}");
      const label = labels[channelOwner]?.trim();
      if (label) queueMicrotask(() => setChannelLabel(label));
    } catch { /* Use the same defaults as the channel menu. */ }
  }, [channelOwner]);
  const {
    state,
    hydrated,
    suggestNextSlotDate,
    createCompletedStoryToCalendar,
    isStoryCompleted,
    canEdit,
    currentUser,
    isAdmin,
    deleteStory,
    supabaseConnected,
  } = useStudio();

  const [blueprints, setBlueprints] = useState<BlueprintStory[]>([EMPTY_BLUEPRINT_TEMPLATE]);
  const [bpHydrated, setBpHydrated] = useState(false);
  const confirmedIds = React.useRef(new Set<string>());
  const [blueprintsCloudHydrated, setBlueprintsCloudHydrated] = useState(false);
  const [blueprintSaveStatus, setBlueprintSaveStatus] = useState<"loading" | "local" | "saving" | "saved" | "error">("local");
  const [blueprintRetry, setBlueprintRetry] = useState(0);
  const [loadRetry, setLoadRetry] = useState(0);
  const [invalidTitleId, setInvalidTitleId] = useState<string | null>(null);
  const [selectedBpId, setSelectedBpId] = useState<string>(EMPTY_BLUEPRINT_TEMPLATE.id);

  const [editingSceneRef, setEditingSceneRef] = useState<{
    partId: string;
    sceneId: string;
  } | null>(null);

  // Markdown Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [rawMd, setRawMd] = useState("");
  const [parsedPreview, setParsedPreview] = useState<BlueprintStory | null>(null);
  const [mdExtracting, setMdExtracting] = useState(false);
  const [mdExtractSource, setMdExtractSource] = useState<"gemini" | "local" | null>(null);

  const extractMarkdownStory = async (markdownText: string) => {
    const trimmed = markdownText.trim();
    if (!trimmed) return;
    const code = `BP-${String(blueprints.length + 1).padStart(3, "0")}`;
    const baseParsed = parseBlueprintMarkdown(trimmed, code);

    setMdExtracting(true);
    setMdExtractSource(null);
    try {
      const res = await fetch("/api/ai-extract-md", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: trimmed }),
      });
      const data = await res.json();
      if (data?.ok && data.source === "gemini" && data.story) {
        const g = data.story;
        const partId = baseParsed.parts[0]?.id ?? `part-${baseParsed.id}-imported`;
        const aiScenes: BlueprintScene[] = Array.isArray(g.scenes) && g.scenes.length > 0
          ? g.scenes.map(
              (
                sc: {
                  title?: string;
                  durationSeconds?: number;
                  narration?: string;
                  visualDescription?: string;
                  cameraMovement?: string;
                  productionMethod?: BlueprintScene["productionMethod"];
                  aiPrompt?: string;
                },
                idx: number
              ) => ({
                ...createEmptyScene(partId, idx + 1),
                title: sc.title || `Scene ${idx + 1}`,
                durationSeconds: Number(sc.durationSeconds) || 25,
                exactNarration: sc.narration || "",
                visualDescription: sc.visualDescription || "",
                cameraMovement: sc.cameraMovement || "Slow Push-in",
                productionMethod: sc.productionMethod || "Blender 3D",
                aiPlan: {
                  ...createEmptyScene(partId, idx + 1).aiPlan,
                  imagePrompt: sc.aiPrompt || "",
                },
              })
            )
          : baseParsed.parts[0]?.scenes ?? [];

        const extractedFormat: VideoFormat =
          g.format === "Short" ? "Short" : "Long-form";

        setParsedPreview({
          ...baseParsed,
          title: g.title || baseParsed.title,
          format: extractedFormat,
          category: g.category || baseParsed.category,
          shortDescription: g.concept || baseParsed.shortDescription,
          fullConcept: g.concept || baseParsed.fullConcept,
          script: {
            ...baseParsed.script,
            hook: g.hook || baseParsed.script.hook,
            fullNarration: g.fullNarration || baseParsed.script.fullNarration,
          },
          parts: [
            {
              ...(baseParsed.parts[0] ?? {
                id: partId,
                partNumber: 1,
                title: "Part 1 — Imported Story",
                description: g.concept || "",
                narrativePurpose: "Imported from MD",
                startTimestamp: "00:00",
                endTimestamp: "05:00",
                targetDuration: "5m",
                narration: g.fullNarration || "",
                visualSummary: "",
                status: "In Progress",
                assignedPerson: channelOwner,
                productionNotes: "",
              }),
              scenes: aiScenes,
            },
          ],
          publishing: {
            ...baseParsed.publishing,
            videoTitle: g.youtubeTitle || baseParsed.publishing.videoTitle,
            alternativeTitles:
              g.alternativeTitles || baseParsed.publishing.alternativeTitles,
            description: g.youtubeDescription || baseParsed.publishing.description,
            tags: g.tags || baseParsed.publishing.tags,
            hashtags: g.hashtags || baseParsed.publishing.hashtags,
            thumbnailPrompt:
              g.thumbnailPrompt || baseParsed.publishing.thumbnailPrompt,
          },
        });
        setMdExtractSource("gemini");
        return;
      }
    } catch {
      // Fallback to local parser below
    } finally {
      setMdExtracting(false);
    }

    setParsedPreview(baseParsed);
    setMdExtractSource("local");
  };

  // Calendar Preview Modal (Mark Story Complete -> Green Open Slots)
  const [calPreviewOpen, setCalPreviewOpen] = useState(false);
  const [previewMonth, setPreviewMonth] = useState<Date>(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => formatYMD(new Date()));
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduledToast, setScheduledToast] = useState<string | null>(null);
  useEffect(()=>{
    if(!scheduledToast) return;
    const id=window.setTimeout(()=>setScheduledToast(null),5000);
    return ()=>window.clearTimeout(id);
  },[scheduledToast]);
  useEffect(()=>{
    const id=window.setTimeout(()=>setScheduledToast(null),0);
    return ()=>window.clearTimeout(id);
  },[selectedBpId]);
  const [scheduledResult, setScheduledResult] = useState<{
    title: string;
    date: string;
    owner: string;
    format: VideoFormat;
    storyId: string;
  } | null>(null);

  // AI Story Generator Modal + Voice Input
  const [preview, setPreview] = useState<BlueprintStory|null>(null);
  const aiController = React.useRef<AbortController | null>(null);
  
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiFormat, setAiFormat] = useState<VideoFormat>("Long-form");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = React.useRef<{ stop: () => void } | null>(null);

  const stopVoiceInput = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
  };

  const closeAI = () => { aiController.current?.abort(); setPreview(null); setAiModalOpen(false); setAiLoading(false); stopVoiceInput(); };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (isListening) {
      stopVoiceInput();
      return;
    }

    const SpeechRec =
      (window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((ev: { error: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((ev: { error: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((ev: { error: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
      }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError("Voice input is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i]?.[0]?.transcript?.trim();
          if (item) parts.push(item);
        }
        const transcript = parts.join(" ").trim();
        if (transcript) {
          setAiPrompt((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = (ev) => {
        setVoiceError(
          ev.error === "not-allowed"
            ? "Microphone permission denied. Please allow mic access."
            : `Voice error: ${ev.error}`
        );
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setVoiceError("Could not start voice input.");
      setIsListening(false);
    }
  };

  const handleDeleteActiveStory = () => {
    if (!canEdit) return;
    if (!isAdmin && activeBp.createdBy && activeBp.createdBy !== currentUser) return;
    if (!window.confirm(`Delete "${activeBp.title}"? This will also remove it from the calendar if scheduled.`)) {
      return;
    }

    const deletedId = activeBp.id;
    // Never delete another owner’s similarly named story.
    const matchingStory = findStoryForBlueprint(state.stories, activeBp);
    if (matchingStory) {
      deleteStory(matchingStory.id);
    }

    if (supabaseConnected) {
      fetch("/api/studio/sync", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blueprintId: deletedId }),
      }).catch(() => {});
    }

    setBlueprints((prev) => {
      const remaining = prev.filter((b) => b.id !== deletedId);
      const next = remaining.find(b => b.createdBy === channelOwner);
      if (!next) {
        const fresh = newDraft(`BP-${String(remaining.length + 1).padStart(3, "0")}`, channelOwner);
        setSelectedBpId(fresh.id);
        return [fresh, ...remaining];
      }
      setSelectedBpId(next.id);
      return remaining;
    });
    setScheduledToast(`Deleted "${activeBp.title}".`);
  };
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
        const parsed = readBlueprints();
        const matched = chooseDraft(parsed, channelOwner, window.location.search);
        if (matched) {
          setBlueprints(parsed);
          setSelectedBpId(matched.id);
        } else {
          const content = parsed.filter(hasBlueprintContent);
          const code = `BP-${String(content.length + 1).padStart(3, "0")}`;
          const fresh = newDraft(code, channelOwner);
          setBlueprints([fresh, ...content]);
          setSelectedBpId(fresh.id);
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
  }, [channelOwner]);

  // Load blueprints from Supabase when connected (single source of truth)
  useEffect(() => {
    if (!bpHydrated || !supabaseConnected) return;
    let cancelled = false;
    fetch("/api/studio/sync", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean; blueprints?: BlueprintStory[] | null } | null) => {
        if (cancelled) return;
        if (!data?.configured || !Array.isArray(data.blueprints)) { setBlueprintSaveStatus("error"); return; }
        confirmedIds.current = new Set(data.blueprints.map(b => b.id));
        const local = readBlueprints();
        const available = reconcile(data.blueprints, local, true);
        const defaultOwner = channelOwner;
        const matched = chooseDraft(available, channelOwner, window.location.search);
        if (matched) {
          setBlueprints(prev => reconcile(available, prev, true));
          setSelectedBpId(prev => local.some(b => b.id === prev && pending(b)) ? prev : matched.id);
        } else {
          const nonEmpty = available.filter(hasBlueprintContent);
          const nextCode = `BP-${String(nonEmpty.length + 1).padStart(3, "0")}`;
          const fresh = newDraft(nextCode, defaultOwner);
          setBlueprints(prev => [fresh, ...reconcile(nonEmpty, prev.filter(hasBlueprintContent), true)]);
          setSelectedBpId(fresh.id);
        }
        setBlueprintsCloudHydrated(true);
      })
      .catch(() => { if (!cancelled) setBlueprintSaveStatus("error"); });
    return () => {
      cancelled = true;
    };
  }, [bpHydrated, supabaseConnected, channelOwner, loadRetry]);

  useEffect(() => {
    if (!bpHydrated) return;
    let cancelled = false;
    let localSaved = true;
    try {
      writeBlueprints(blueprints);
    } catch { localSaved = false; }
    if (!supabaseConnected || !blueprintsCloudHydrated) {
      queueMicrotask(() => {
        if (!cancelled) setBlueprintSaveStatus(!localSaved ? "error" : supabaseConnected ? "loading" : "local");
      });
      return () => { cancelled = true; };
    }
    const syncable = blueprints.filter(b => pending(b) && (isAdmin || b.createdBy === currentUser));
    if (syncable.length === 0) {
      queueMicrotask(() => { if (!cancelled) setBlueprintSaveStatus(!localSaved ? "error" :
        confirmedIds.current.has(selectedBpId) ? "saved" : "local"); });
      return () => { cancelled = true; };
    }
    queueMicrotask(() => { if (!cancelled) setBlueprintSaveStatus("saving"); });
    const timer = setTimeout(() => {
      saveRows("blueprints", syncable, () => cancelled).then(() => {
        if (!cancelled) {
          syncable.forEach(b => confirmedIds.current.add(b.id));
          setBlueprints(prev => acknowledge(prev, syncable));
          setBlueprintSaveStatus(confirmedIds.current.has(selectedBpId) ? "saved" : "local");
        }
      }).catch(() => { if (!cancelled) setBlueprintSaveStatus("error"); });
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [blueprints, bpHydrated, supabaseConnected, blueprintsCloudHydrated, isAdmin, currentUser, blueprintRetry, channelOwner, selectedBpId]);

  const visibleBlueprints = useMemo(() => {
    const list = blueprints.filter(b => b.createdBy === channelOwner);
    return list.length > 0 ? list : [{ ...EMPTY_BLUEPRINT_TEMPLATE, createdBy: channelOwner }];
  }, [blueprints, channelOwner]);

  const createStory=React.useCallback(()=>{
    if(!canEdit)return;
    const code="BP-"+String(blueprints.length+1).padStart(3,"0");
    const created=newDraft(code,channelOwner);
    setBlueprints(prev=>[created,...prev]);
    setSelectedBpId(created.id);
    setScheduledToast(null);
    setSection("Concept");
  },[canEdit,blueprints.length,channelOwner]);
  useEffect(()=>{
    window.addEventListener("studio-create-story",createStory);
    return ()=>window.removeEventListener("studio-create-story",createStory);
  },[createStory]);
  const activeBp = visibleBlueprints.find((b) => b.id === selectedBpId) ?? visibleBlueprints[0];
  const activeBpFormat = activeBp.format;

  const patchBp = (partial: Partial<BlueprintStory>) => {
    if (!canEdit || !activeBp) return;
    const revision = crypto.randomUUID();
    const today = new Date().toISOString().slice(0, 10);
    setBlueprints((prev) => {
      const exists = prev.some((b) => b.id === activeBp.id);
      const base = exists ? prev : [{ ...activeBp, createdBy: channelOwner }, ...prev];
      return base.map((b) =>
        b.id === activeBp.id
          ? edited({ ...b, ...partial, createdBy: b.createdBy || channelOwner, updatedAt: today }, revision)
          : b
      );
    });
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

  const suggestedSlotDates = (() => {
    const existing = findStoryForBlueprint(state.stories, activeBp);
    const targetOwner = channelOwner;
    const todayStr = formatYMD(new Date());
    return new Set(previewCells.filter((cell) => cell.inMonth && cell.dateStr >= todayStr &&
      preferredChannelSlot(state.stories, cell.dateStr, activeBpFormat, targetOwner, existing?.id)).map((cell) => cell.dateStr));
  })();

  const openMarkCompleteCalendar = () => {
    if (!activeBp.title.trim()) {
      setScheduledToast(null);
      setInvalidTitleId(activeBp.id);
      setSection("Concept");
      requestAnimationFrame(() => document.getElementById("story-title")?.focus());
      return;
    }
    setScheduledResult(null);
    setScheduleError(null);
    const existing = findStoryForBlueprint(state.stories, activeBp);
    const owner = channelOwner;
    const next = existing?.uploadDate || suggestNextSlotDate(activeBp.format, undefined, owner, existing?.id);
    setSelectedDate(next);
    const [y, m] = next.split("-").map(Number);
    if (y && m) setPreviewMonth(new Date(y, m - 1, 1));
    setCalPreviewOpen(true);
  };

  const confirmScheduleToCalendar = () => {
    const cleanTitle = activeBp.title.trim();
    if (!cleanTitle) return;
    const targetOwner = channelOwner;

    const existing = findStoryForBlueprint(state.stories, activeBp);
    if ((activeBp.storyId || activeBp.overallStatus === "Ready" || activeBp.overallStatus === "Completed") && !existing) {
      setScheduleError("Could not uniquely find the scheduled story. Open its calendar details before rescheduling to avoid duplicates.");
      return;
    }
    const { storyId, date, code } = createCompletedStoryToCalendar({
      title: cleanTitle,
      format: activeBp.format,
      notes: activeBp.script.fullNarration || activeBp.shortDescription || activeBp.fullConcept,
      scheduledDate: selectedDate,
      createdBy: targetOwner,
      blueprintId: activeBp.id,
      existingStoryId: existing?.id,
      code: activeBp.code,
    });
    patchBp({ overallStatus: "Ready", createdBy: targetOwner, storyId, code, publishing: { ...activeBp.publishing, publishingDate: date } });
    setScheduledResult({
      title: cleanTitle,
      date,
      owner: targetOwner,
      format: activeBp.format,
      storyId,
    });
    setScheduledToast(
      `"${cleanTitle}" scheduled on ${displayDate(date)} in ${channelLabel} Calendar (${activeBp.format})!`
    );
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
    aiController.current?.abort();
    const controller = new AbortController();
    aiController.current = controller;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai-story", {
        signal:controller.signal, method:"POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, format: aiFormat }),
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (data?.ok && data.story) {
        const gen = data.story;
        const generated = newDraft("BP-" + String(blueprints.length+1).padStart(3,"0"), channelOwner, aiFormat);
        generated.productionType = activeBp.productionType;
        const partId = generated.parts[0].id;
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

        setPreview({ ...generated,
          title: gen.title,
          format: gen.format,
          category: gen.category,
          shortDescription: gen.concept,
          fullConcept: gen.concept,
          script: {
            ...generated.script,
            hook: gen.hook,
            fullNarration: gen.fullNarration,
          },
          parts: [
            {
              ...generated.parts[0],
              scenes: newScenes,
            },
          ],
          publishing: {
            ...generated.publishing,
            videoTitle: gen.youtubeTitle,
            alternativeTitles: gen.alternativeTitles,
            description: gen.youtubeDescription,
            tags: gen.tags,
            hashtags: gen.hashtags,
            thumbnailPrompt: gen.thumbnailPrompt,
          },
        });
        return;
      } else {
        setAiError(data?.error || "Could not generate the story. Please try again.");
      }
    } catch {
      if (!controller.signal.aborted) setAiError("Could not generate the preview. Your story is unchanged.");
    } finally {
      if (!controller.signal.aborted) setAiLoading(false);
    }
  };

  if (!hydrated || !bpHydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-[var(--bg-card)]" />
        <div className="h-48 rounded-[20px] bg-[var(--bg-card)]" />
      </div>
    );
  }

  const formatTheme = getFormatTheme(activeBp.format);
  const isShortFormat = formatTheme.isShort;
  const steps = [
    { name: "Concept", done: Boolean(activeBp.title.trim()) },
    { name: "Script", done: Boolean(activeBp.script.fullNarration.trim()) },
    { name: "Scenes", done: activeBp.parts.some(p => p.scenes.some(s => s.visualDescription?.trim())) },
    { name: "YouTube", done: Boolean(activeBp.publishing.videoTitle.trim() && activeBp.publishing.description.trim()) },
  ];
  const panel = (name: string) => ({
    tabIndex: -1,
    "aria-label": name + " editor",
    id: "editor-" + name,
    className: "scroll-mt-24 min-w-0 lg:col-span-6 " + (section === name ? "block" : "hidden lg:block"),
  });
  const wordCount = activeBp.script.fullNarration.trim().match(/\S+/g)?.length ?? 0;
  const seconds = Math.round(wordCount * 60 / 130);
  const titleInvalid = invalidTitleId === activeBp.id && !activeBp.title.trim();
  const stepIndex = steps.findIndex(step => step.name === section);
  const moveToSection = (name: string) => {
    setSection(name);
    requestAnimationFrame(() => {
      const target = document.getElementById("editor-" + name);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  };
  return (
    <div className="space-y-4">
      {/* Top Header */}
      <PageHeader
        title="New Story"
        subtitle={`${channelLabel} · ${activeBp.code}`}
        actions={
          <div className="story-actions grid grid-cols-2 gap-2 w-full sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            {canEdit && (
              <button
                onClick={() => {
                  setAiError(null); setPreview(null);
                  setAiFormat(activeBp.format);
                  setAiModalOpen(true);
                }}
                className="col-span-2 sm:col-span-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3924A5] to-[#2769E8] px-5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                AI Story Writer
              </button>
            )}
            {canEdit && (
              <NewStory className={secondaryBtnClass} manual={createStory}/>
            )}
            {canEdit && (
              <button
                onClick={() => {
                  setParsedPreview(null);
                  setImportOpen(true);
                }}
                className={secondaryBtnClass}
              >
                <Upload className="h-4 w-4 shrink-0" />
                Import Markdown
              </button>
            )}
          </div>
        }
      />

      <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
        <span aria-hidden="true" className={`size-2 rounded-full ${blueprintSaveStatus==="error"?"bg-rose-500":blueprintSaveStatus==="saved"?"bg-emerald-600":blueprintSaveStatus==="saving"?"bg-blue-500":"bg-slate-400"}`}/>
        {blueprintSaveStatus === "loading" ? "Loading cloud drafts…" : blueprintSaveStatus === "saving" ? "Saving story…" : blueprintSaveStatus === "saved" ? "Story saved to cloud" : blueprintSaveStatus === "error" ? supabaseConnected && !blueprintsCloudHydrated ? "Could not load cloud drafts. Keep this page open." : "Story save failed. Keep this page open and retry." : "Story stored on this device"}
        {blueprintSaveStatus === "error" && <button type="button" className={secondaryBtnClass} onClick={() => {
          if (supabaseConnected && !blueprintsCloudHydrated) {
            setBlueprintSaveStatus("loading");
            setLoadRetry(n => n + 1);
          } else setBlueprintRetry(n => n + 1);
        }}>{supabaseConnected && !blueprintsCloudHydrated ? "Retry loading" : "Retry save"}</button>}
      </div>
      {scheduledToast && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-[#16A34A]/40 bg-[#16A34A]/10 px-4 py-3 text-xs font-semibold text-[#16A34A] dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {scheduledToast}
          </span>
          <Link href="/" className="underline">
            View on Dashboard Calendar →
          </Link>
        </div>
      )}

      {canEdit && <StoryTools key={activeBp.id} draft={activeBp} owner={channelOwner} rows={visibleBlueprints} switchDraft={id=>{setScheduledToast(null);setSelectedBpId(id);setSection("Concept");}}
          author={currentUser} cloud={!!supabaseConnected} patch={patchBp}
          code={"BP-"+String(blueprints.length+1).padStart(3,"0")} open={story=>{
            const next = edited(story);
            setBlueprints(prev=>[next,...prev]);
            setSelectedBpId(next.id); setSection("Concept");
          }}/>}
        <nav aria-label="Story sections" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">{steps.filter(step => step.done).length} of 4 sections filled</span>

        </div>
          <div className="grid grid-cols-4 gap-1 sm:gap-2 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-1">
          {steps.map(({ name, done }, index) => (
            <button key={name} type="button" aria-controls={"editor-" + name}
              aria-current={section === name ? "step" : undefined}
              onClick={() => {
                setSection(name);
                if (window.matchMedia("(min-width: 1024px)").matches)
                  requestAnimationFrame(() => document.getElementById("editor-" + name)?.scrollIntoView({ block: "start" }));
              }}
              className={`flex min-h-14 flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${section === name ? "bg-blue-700 text-white shadow-sm" : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"}`}>
              {done ? <CheckCircle2 aria-label="Filled" className={section===name?"size-5":"size-5 text-emerald-700 dark:text-emerald-400"} /> : <span className="grid size-5 place-items-center rounded-full border border-current/40 text-[11px]" aria-hidden="true">{index + 1}</span>}
              {name}
            </button>
          ))}
        </div>
      </nav>
      <section {...panel("Concept")}>
      {/* 1. STORY CONCEPT (Category & Target Audience removed per user request) */}
      <BorderGlow>
        <Card className={`p-4 sm:p-6 space-y-4 transition-colors ${formatTheme.softCardClass}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <BookOpen className={`h-4 w-4 shrink-0 ${formatTheme.accentTextClass}`} />
              <span className={`font-heading text-sm font-bold uppercase tracking-wider ${formatTheme.accentTextClass}`}>
                Story Concept
              </span>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${formatTheme.badgeClass}`}>
                  {formatTheme.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] p-1">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    patchBp({
                      format: "Short",
                      targetDuration: "45–60 seconds",
                    })
                  }
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-bold transition whitespace-nowrap ${
                    isShortFormat
                      ? FORMAT_COLOR_THEMES.Short.activePillClass
                      : `border-transparent ${FORMAT_COLOR_THEMES.Short.inactiveHoverClass}`
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  Short Video
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    patchBp({
                      format: "Long-form",
                      targetDuration: "6–7 minutes",
                    })
                  }
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-bold transition whitespace-nowrap ${
                    !isShortFormat
                      ? FORMAT_COLOR_THEMES["Long-form"].activePillClass
                      : `border-transparent ${FORMAT_COLOR_THEMES["Long-form"].inactiveHoverClass}`
                  }`}
                >
                  <Film className="h-3.5 w-3.5 shrink-0" />
                  Long Video
                </button>
              </div>
              <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-[11px] font-mono text-[var(--text-muted)] whitespace-nowrap">
                {activeBp.language} · {activeBp.targetDuration}
              </span>
                  {(!activeBp.productionType || ["Hybrid","3D Animation"].includes(activeBp.productionType)) && <button
                type="button"
                onClick={() => {
                  const scenes = activeBp.parts.flatMap((p) => p.scenes);
                  const brief = [
                    `TITLE: ${activeBp.title || "Untitled"}`,
                    `FORMAT: ${activeBp.format === "Long-form" ? "Long Video" : "Short Video"}`,
                    `SUMMARY / CONCEPT:\n${activeBp.fullConcept || activeBp.shortDescription || "N/A"}`,
                    activeBp.script.hook ? `HOOK:\n${activeBp.script.hook}` : "",
                    `FULL NARRATION:\n${activeBp.script.fullNarration || "N/A"}`,
                    `VISUAL STYLE & SCENES (${scenes.length}):\n${
                      scenes.length > 0
                        ? scenes
                            .map(
                              (sc) =>
                                `Scene ${sc.sceneNumber} — ${sc.title} (${sc.durationSeconds}s | Style: ${sc.productionMethod}${
                                  sc.cameraMovement ? ` | Camera: ${sc.cameraMovement}` : ""
                                }${
                                  sc.soundDesign.backgroundMusic || sc.soundDesign.soundEffects
                                    ? ` | Audio: ${sc.soundDesign.backgroundMusic || sc.soundDesign.soundEffects}`
                                    : ""
                                })\nVisual: ${sc.visualDescription || "N/A"}${
                                  sc.aiPlan.imagePrompt ? `\nAI Prompt: ${sc.aiPlan.imagePrompt}` : ""
                                }`
                            )
                            .join("\n\n")
                        : "Blender 3D Animation"
                    }`,
                  ]
                    .filter(Boolean)
                    .join("\n\n---\n\n");
                  handleCopyText("blenderBrief", brief);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[#2563EB]/45 hover:text-[#2563EB]"
                title="Copy summary, narration & visual style for Blender AI"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                {copiedField === "blenderBrief" ? "Copied for Blender!" : "Copy for Blender AI"}
                  </button>}
            </div>
          </div>

          <div>
            <label htmlFor="story-title" className={labelClass}>Story Title</label>
            <input id="story-title"
              aria-required="true" aria-invalid={titleInvalid}
              aria-describedby={titleInvalid ? "story-title-error" : undefined}
              className={inputClass + " scroll-mt-24 font-heading font-semibold" + (titleInvalid ? " ring-2 ring-red-500" : "")}
              disabled={!canEdit}
              placeholder="Enter story title..."
              value={activeBp.title}
              onChange={(e) => {
                if (e.target.value.trim()) setInvalidTitleId(null);
                patchBp({ title: e.target.value });
              }}
            />
            {titleInvalid && <p id="story-title-error" role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">Enter a story title before scheduling.</p>}
          </div>


          <div>
            <CastField cast={activeBp.cast||[]} disabled={!canEdit} change={(cast:NonNullable<BlueprintStory["cast"]>)=>{
              patchBp({cast,parts:activeBp.parts.map(p=>({...p,scenes:p.scenes.map(s=>({...s,characterIds:s.characterIds?.filter(id=>cast.some(c=>c.id===id))}))}))});
            }}/>
          </div>
          <div>
            <label className={labelClass}>Production type
              <select className={inputClass} disabled={!canEdit} value={activeBp.productionType || "Hybrid"}
                onChange={e=>patchBp({productionType:e.target.value as BlueprintStory["productionType"]})}>
                {["Hybrid","AI Video","3D Animation","Motion Graphics"].map(type=><option key={type}>{type}</option>)}
              </select>
            </label>
            <label htmlFor="story-summary" className={labelClass}>Story Concept / Summary</label>
            <textarea id="story-summary"
              rows={3}
              disabled={!canEdit}
              className={inputClass + " min-h-[88px] leading-relaxed"}
              placeholder="Write what happens in this video..."
              value={activeBp.fullConcept || activeBp.shortDescription}
              onChange={(e) =>
                patchBp({ fullConcept: e.target.value, shortDescription: e.target.value })
              }
            />
          </div>
        </Card>
      </BorderGlow>
      </section>

      {/* 2. SPLIT WORKSPACE: EK TARAF PURA NARRATION | EK TARAF VISUAL KYA-KYA AAYEGA */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <section {...panel("Script")}>
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-[#2769E8]" />
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Narration
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-mono text-[var(--text-muted)]">
                {wordCount} {wordCount === 1 ? "word" : "words"} · {wordCount ? "~" : ""}{Math.floor(seconds / 60)}m {seconds % 60}s
              </span>
              <span className={blueprintSaveStatus === "error" ? "text-red-700 dark:text-red-300" : "text-[var(--text-muted)]"}>
                {{local: "On device", loading: "Loading…", saving: "Saving…", saved: "Cloud saved", error: "Check sync"}[blueprintSaveStatus]}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="story-hook" className={labelClass}>Hook (Opening Line)</label>
            <textarea id="story-hook"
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
            <label htmlFor="story-script" className={labelClass}>Full Narration Script (Hinglish / Hindi / English)</label>
            <textarea id="story-script"
              rows={14}
              disabled={!canEdit}
              className={inputClass + " min-h-48 h-[38dvh] lg:h-auto lg:min-h-[340px] leading-relaxed"}
              placeholder="Write the complete spoken narration here..."
              value={activeBp.script.fullNarration}
              onChange={(e) =>
                patchBp({ script: { ...activeBp.script, fullNarration: e.target.value } })
              }
            />
          </div>
        </Card>
        </section>

        <section {...panel("Scenes")}>
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#3924A5] dark:text-[#BEB2FF]" />
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Scenes & 3D visuals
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

                    <CastField scene cast={(activeBp.cast||[]).filter(c=>sc.characterIds?.includes(c.id))} disabled={!canEdit} change={(next:NonNullable<BlueprintStory["cast"]>)=>{
                      const merged=new Map((activeBp.cast||[]).map(c=>[c.id,c]));
                      next.forEach(c=>merged.set(c.id,c));
                      patchBp({cast:[...merged.values()],parts:activeBp.parts.map(p=>p.id!==part.id?p:{...p,scenes:p.scenes.map(s=>s.id!==sc.id?s:{...s,characterIds:next.map(c=>c.id)})})});
                    }}/>
                    <div>
                      <label htmlFor={`visual-${part.id}-${sc.id}`} className={labelClass}>Scene description</label>
                      <textarea id={`visual-${part.id}-${sc.id}`}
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
                        Scene Editor (AI / Blender / Sound)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
        </section>
      </div>

      <section {...panel("YouTube")}>
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-3">
          <div className="flex items-center gap-2">
            <PlaySquare className="h-5 w-5 text-[#DC2626]" />
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              YouTube Details (Title, Description, Tags & Thumbnail)
            </h2>
          </div>
          <Badge variant="blue">{activeBp.storyId && isStoryCompleted(activeBp.storyId) ? "Marked published" : activeBp.storyId ? "Scheduled" : "Draft"}</Badge>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div>
              <div className="flex flex-wrap gap-1 items-center justify-between mb-1">
                <label htmlFor="video-title" className={labelClass + " mb-0"}>YouTube Video Title</label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {activeBp.publishing.videoTitle.length} / 100
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText("yt-title", activeBp.publishing.videoTitle)}
                    className="inline-flex min-h-11 min-w-11 items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === "yt-title" ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>
              <input id="video-title"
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
              <label htmlFor="alternate-titles" className={labelClass}>Alternative Titles</label>
              <input id="alternate-titles"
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
              <div className="flex flex-wrap gap-1 items-center justify-between mb-1">
                <label htmlFor="video-description" className={labelClass + " mb-0"}>YouTube Description</label>
                <button
                  type="button"
                  onClick={() => handleCopyText("yt-desc", activeBp.publishing.description)}
                  className="inline-flex min-h-11 min-w-11 items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === "yt-desc" ? "Copied!" : "Copy"}
                </button>
              </div>
              <textarea id="video-description"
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
                <div className="flex flex-wrap gap-1 items-center justify-between mb-1">
                  <label htmlFor="video-tags" className={labelClass + " mb-0"}>YouTube Tags (Comma-separated)</label>
                  <button
                    type="button"
                    onClick={() => handleCopyText("yt-tags", activeBp.publishing.tags)}
                    className="inline-flex min-h-11 min-w-11 items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === "yt-tags" ? "Copied!" : "Copy"}
                  </button>
                </div>
                <input id="video-tags"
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
                <label htmlFor="video-hashtags" className={labelClass}>Hashtags</label>
                <input id="video-hashtags"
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
                <label htmlFor="video-playlist" className={labelClass}>Playlist</label>
                <input id="video-playlist"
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
                <label htmlFor="publishing-status" className={labelClass}>Publishing Status & URL</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input id="publishing-status" className={inputClass} readOnly value={activeBp.storyId && isStoryCompleted(activeBp.storyId) ? "Marked published" : activeBp.storyId ? "Scheduled" : "Draft"}/>
                  <input aria-label="YouTube video URL"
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
              <StudioImage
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
              <MediaUpload key={activeBp.id} owner={channelOwner} kind="image" onSave={(thumbnailDataUrl,thumbnailName)=>patchBp({publishing:{...activeBp.publishing,thumbnailDataUrl,thumbnailName}})}/>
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
      </section>

      <nav aria-label="Previous and next section" className="flex flex-wrap justify-between gap-2 lg:hidden">
        {stepIndex > 0 && <button type="button" className={secondaryBtnClass} onClick={() => moveToSection(steps[stepIndex - 1].name)}>
          <ChevronLeft className="size-4" aria-hidden="true" /> {steps[stepIndex - 1].name}
        </button>}
        {stepIndex < steps.length - 1 && <button type="button" className={secondaryBtnClass + " ml-auto"} onClick={() => moveToSection(steps[stepIndex + 1].name)}>
          Next: {steps[stepIndex + 1].name} <ChevronRight className="size-4" aria-hidden="true" />
        </button>}
      </nav>
      {canEdit && (
        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-center justify-between gap-3 border-t border-[var(--border-card)] pt-4">
          <button
            type="button"
            onClick={handleDeleteActiveStory}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full justify-center dark:text-red-300 px-4 py-2 text-xs font-semibold text-[#DC2626] transition hover:bg-[#DC2626]/15"
          >
            <Trash2 className="h-4 w-4" />
            Delete Story
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeBp.overallStatus === "Ready" && (
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#16A34A]/40 bg-[#16A34A]/10 px-4 text-xs font-bold text-[#16A34A] dark:text-emerald-300"
              >
                <CheckCircle2 className="h-4 w-4" />
                Scheduled · View Calendar
              </Link>
            )}
            <SpecularButton onClick={openMarkCompleteCalendar}>
              <CalendarDays className="h-4 w-4" />
              {activeBp.overallStatus === "Ready" ? "Reschedule Date" : "Review & Schedule"}
            </SpecularButton>
          </div>
        </div>
      )}

      {/* Scene Editor Modal */}
      <SceneEditorModal
        key={editingScene?.id || "closed"}
        productionType={activeBp.productionType || "Hybrid"} owner={channelOwner}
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
                Choose a `.md` / `.txt` file from your device or paste a Markdown story below.
              </p>
              <label className={secondaryBtnClass + " w-full cursor-pointer justify-center text-xs"}>
                <Upload className="h-4 w-4" />
                Choose .md File from Device
                <input
                  type="file"
                  accept=".md,.markdown,.txt,text/markdown,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const text = String(reader.result ?? "");
                      setRawMd(text);
                      extractMarkdownStory(text);
                    };
                    reader.readAsText(f);
                  }}
                />
              </label>
              {mdExtracting && (
                <div className="flex items-center gap-2 rounded-xl border border-[#2563EB]/35 bg-[#2563EB]/10 px-3.5 py-2.5 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD]">
                  <Sparkles className="h-4 w-4 animate-spin" />
                  Extracting story, scenes, narration &amp; YouTube details with Gemini AI...
                </div>
              )}
              <textarea
                rows={10}
                className={inputClass + " min-h-[220px] font-mono text-xs"}
                placeholder={"# Title\n## Story Overview\n- **Format:** Long-form\n### Part 1: Hook\n#### Scene 1: Opening\n- **Narration:** ..."}
                value={rawMd}
                onChange={(e) => setRawMd(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setImportOpen(false)}
                  disabled={mdExtracting}
                  className={secondaryBtnClass}
                >
                  Cancel
                </button>
                <button
                  disabled={mdExtracting || !rawMd.trim()}
                  onClick={() => extractMarkdownStory(rawMd)}
                  className={primaryBtnClass}
                >
                  <Sparkles className="h-4 w-4" />
                  {mdExtracting ? "Extracting..." : "Extract with AI & Preview"}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#16A34A]/35 bg-[#16A34A]/10 p-3 text-xs text-[#16A34A] dark:text-emerald-300">
                <span>
                  Extracted <strong>{parsedPreview.parts.length} Part(s)</strong> and{" "}
                  <strong>
                    {parsedPreview.parts.reduce((a, p) => a + p.scenes.length, 0)} Scene(s)
                  </strong>
                  .
                </span>
                <span className="rounded-full bg-[#16A34A]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                  {mdExtractSource === "gemini" ? "Gemini AI Extracted" : "Local MD Parsed"}
                </span>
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
                    const tagged = { ...parsedPreview, createdBy: channelOwner };
                    setBlueprints((prev) => [edited(tagged), ...prev]);
                    setSelectedBpId(tagged.id);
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
        onClose={closeAI}
        title="AI Story Writer"
        maxWidth="max-w-xl"
      >
        {preview ? <div className="space-y-4">
          <h3 className="font-bold">{preview.title}</h3>
          <p>{preview.fullConcept}</p>
          <p className="whitespace-pre-wrap">{preview.script.fullNarration}</p>
          {preview.parts[0].scenes.map((scene,i)=><p key={scene.id}>{i+1}. {scene.visualDescription}</p>)}
          <p className="text-sm">{preview.publishing.videoTitle} · {preview.publishing.tags}</p>
          <div className="flex flex-wrap gap-2">
            <button className={primaryBtnClass} onClick={()=>{
              setBlueprints(prev=>[edited(preview), ...prev.filter(b=>b.id!==activeBp.id || hasBlueprintContent(b))]);
              setSelectedBpId(preview.id); setSection("Concept"); setAiPrompt(""); closeAI();
            }}>Save as new draft</button>
            {!activeBp.storyId && hasBlueprintContent(activeBp) && <button className={secondaryBtnClass} onClick={()=>{
              if (!window.confirm("Replace this draft? A separate backup will stay in the story list.")) return;
              const backup = edited({...activeBp, id:crypto.randomUUID(),code:preview.code,title:"Backup · "+(activeBp.title || activeBp.code)});
              setBlueprints(prev=>[backup,...prev]);
              patchBp({...preview,id:activeBp.id,code:activeBp.code,createdAt:activeBp.createdAt});
              setSection("Concept"); setAiPrompt(""); closeAI();
            }}>Replace draft &amp; keep backup</button>}
            <button className={secondaryBtnClass} onClick={()=>setPreview(null)}>Edit prompt</button>
          </div>
        </div> : <form onSubmit={handleGenerateWithAI} className="space-y-4">
          {aiError && <p role="alert" className="text-sm text-[var(--text-primary)]">{aiError}</p>}
          <p className="text-xs text-[var(--text-muted)]">
            Apna topic ya idea likho. AI Concept, Script, Scenes aur YouTube details ka draft banayega.
          </p>

          <div>
            <label className={labelClass}>Video Format</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAiFormat("Short")}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border text-xs font-bold transition ${
                  aiFormat === "Short"
                    ? FORMAT_COLOR_THEMES.Short.activePillClass
                    : `border-[var(--border-card)] bg-[var(--bg-elevated)] ${FORMAT_COLOR_THEMES.Short.inactiveHoverClass}`
                }`}
              >
                <Smartphone className="h-4 w-4" />
                Short Video
              </button>
              <button
                type="button"
                onClick={() => setAiFormat("Long-form")}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border text-xs font-bold transition ${
                  aiFormat === "Long-form"
                    ? FORMAT_COLOR_THEMES["Long-form"].activePillClass
                    : `border-[var(--border-card)] bg-[var(--bg-elevated)] ${FORMAT_COLOR_THEMES["Long-form"].inactiveHoverClass}`
                }`}
              >
                <Film className="h-4 w-4" />
                Long Video
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className={labelClass + " mb-0"}>What should this story be about?</label>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition ${
                  isListening
                    ? "animate-pulse border-[#DC2626] bg-[#DC2626] text-white shadow-sm shadow-[#DC2626]/30"
                    : "border-[#2563EB]/35 bg-[#2563EB]/10 text-[#2563EB] hover:bg-[#2563EB]/20 dark:text-[#93C5FD]"
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    Stop Listening
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    Speak Idea
                  </>
                )}
              </button>
            </div>
            <textarea
              required
              rows={4}
              className={inputClass + " min-h-[110px]"}
              placeholder="Type or click 'Speak Idea' to dictate your story in Hinglish / English..."
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
            {voiceError && (
              <p className="mt-1.5 text-xs font-medium text-[#DC2626]">{voiceError}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                closeAI();
              }}
              className={secondaryBtnClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={aiLoading} className={primaryBtnClass}>
              <Sparkles className="h-4 w-4" />
              {aiLoading ? "Generating..." : "Generate preview"}
            </button>
          </div>
        </form>}
      </Modal>

      {/* Calendar Preview Modal (Mark Story Complete -> Green Open Slots) */}
      <Modal
        open={calPreviewOpen}
        onClose={() => {
          setCalPreviewOpen(false);
          setScheduledResult(null);
        }}
        title={
          scheduledResult
            ? "Story Scheduled Successfully!"
            : "Schedule Preview — Confirm Calendar Date"
        }
        maxWidth="max-w-3xl"
      >
        {scheduledResult ? (
          <div className="space-y-5 py-2 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#16A34A]/15 text-[#16A34A]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-heading text-lg font-extrabold text-[var(--text-primary)]">
                {scheduledResult.title}
              </h3>
              <p className="text-sm text-[var(--text-muted)]">
                Scheduled on{" "}
                <strong className="font-mono text-[#16A34A]">{displayDate(scheduledResult.date)}</strong>{" "}
                in{" "}
                <strong className="text-[#2563EB]">{channelLabel} Calendar</strong>{" "}
                ({scheduledResult.format === "Short" ? "Short Video" : "Long Video"}).
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <Link
                href="/"
                onClick={() => {
                  setCalPreviewOpen(false);
                  setScheduledResult(null);
                }}
                className={primaryBtnClass}
              >
                <CalendarDays className="h-4 w-4" />
                View on Dashboard Calendar
              </Link>
              <Link
                href={`/stories/${encodeURIComponent(scheduledResult.storyId)}`}
                onClick={() => {
                  setCalPreviewOpen(false);
                  setScheduledResult(null);
                }}
                className={secondaryBtnClass}
              >
                Open Story Details
              </Link>
              <button
                type="button"
                onClick={() => {
                  const code = `BP-${String(blueprints.length + 1).padStart(3, "0")}`;
                  const created = newDraft(code, channelOwner);
                  setBlueprints((prev) => [created, ...prev]);
                  setSelectedBpId(created.id);
                  setSection("Concept");
                  setCalPreviewOpen(false);
                  setScheduledToast(null);
                  setScheduledResult(null);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={secondaryBtnClass}
              >
                <Plus className="h-4 w-4" />
                Create Another Story
              </button>
            </div>
          </div>
        ) : (
        <div className="space-y-4">
          {scheduleError && <p role="alert" className="text-sm text-[var(--text-primary)]">{scheduleError}</p>}

          <div className="rounded-2xl border border-[#16A34A]/35 bg-[#16A34A]/10 p-3.5 text-xs space-y-1">
            <div className="font-semibold text-[var(--text-primary)]">
              Is tareek ko schedule ho raha hai{" "}
              <span className="text-[#2563EB] dark:text-[#93C5FD] font-bold">
                ({channelLabel} Calendar)
              </span>
              :{" "}
              <span className="font-mono text-sm font-bold text-[#16A34A] dark:text-emerald-300">
                {displayDate(selectedDate)}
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
                const d = shiftCalendarMonth(previewMonth, -1);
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
                const d = shiftCalendarMonth(previewMonth, 1);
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
              const targetCalOwner = channelOwner;
              const existing = state.stories.filter(
                (s) =>
                  s.uploadDate === cell.dateStr &&
                  (s.createdBy || "Yuvraj") === targetCalOwner
              );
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
                      ? FORMAT_COLOR_THEMES["Long-form"].solidCellClass
                      : hasShort
                      ? FORMAT_COLOR_THEMES.Short.solidCellClass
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
                  const nextDate = suggestNextSlotDate(activeBp.format, selectedDate, channelOwner, findStoryForBlueprint(state.stories, activeBp)?.id);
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
                Keep & Schedule ({displayDate(selectedDate)})
              </button>
            </div>
          </div>
        </div>
        )}
      </Modal>
    </div>
  );
}
