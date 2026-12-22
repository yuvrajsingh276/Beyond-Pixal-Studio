"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { ContentPillar, Story, StudioState, UserRole, VideoFormat } from "@/types/studio";
import { INITIAL_STUDIO_STATE } from "@/data/sampleData";
import { useAuth } from "@/components/AuthGate";
import type { BlueprintStory } from "@/types/blueprint";
import { readBlueprints, writeBlueprints } from "@/lib/blueprintStorage";
import { edited, pending, reconcile, acknowledge, saveRows } from "@/lib/draftSync";
import { applyScheduledStory } from "@/lib/scheduling";
import { applyStoryProgress } from "@/lib/storyProgress";
import { localDateKey, suggestChannelSlot } from "@/lib/productionInsights";

const STORAGE_KEY = "beyond_pixels_studio_v3";

export type AdminViewFilter = "ALL" | "Yuvraj" | "Shuvashish" | "Advit";

export interface QuickIdeaInput {
  title: string;
  pillar: ContentPillar;
  format: VideoFormat;
  shortsPlanned: number;
  makeByDate: string;
  uploadDate: string;
  howToMake: string;
}

export interface AutoScheduleStoryInput {
  title: string;
  format: VideoFormat;
  notes: string;
  scheduledDate?: string;
  createdBy?: string;
  blueprintId?: string;
  existingStoryId?: string;
  code?: string;
}

interface StudioContextValue {
  state: StudioState;
  hydrated: boolean;
  updateState: (updater: (prev: StudioState) => StudioState, log?: { action: string; module: string; target: string }) => void;
  logActivity: (action: string, module: string, target: string) => void;
  addIdeaWithCalendar: (input: QuickIdeaInput) => string;
  suggestNextSlotDate: (format: VideoFormat, afterDateYMD?: string, owner?: string, excludeId?: string) => string;
  createCompletedStoryToCalendar: (input: AutoScheduleStoryInput) => { storyId: string; date: string; code: string };
  setEpisodeCompleted: (storyId: string, completed: boolean) => void;
  setStoryProductionStep: (storyId: string, step: number) => void;
  deleteStory: (storyId: string) => void;
  isStoryCompleted: (storyId: string) => boolean;
  resetToSample: () => void;
  clearAllData: () => void;
  importWorkspaceJson: (jsonStr: string) => { ok: boolean; error?: string };
  exportWorkspaceJson: () => string;
  canEdit: boolean;
  canManageTeam: boolean;
  activeRole: UserRole;
  currentUser: string;
  isAdmin: boolean;
  adminViewFilter: AdminViewFilter;
  setAdminViewFilter: (filter: AdminViewFilter) => void;
  isVisibleToViewer: (createdBy?: string) => boolean;
  supabaseConnected: boolean;
  storySyncStatus: "checking" | "local" | "saving" | "saved" | "error";
  retryStorySync: () => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const EMPTY_STATE: StudioState = {
  ...INITIAL_STUDIO_STATE,
  stories: [],
  research: [],
  projects: [],
  blenderProjects: [],
  voiceovers: [],
  assets: [],
  publishing: [],
  analytics: [],
  calendar: [],
  activity: [],
};

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const currentUser = user || "Yuvraj";
  const isAdmin = currentUser === "Yuvraj";
  const [adminViewFilter, setAdminViewFilter] = useState<AdminViewFilter>("Shuvashish");

  const [state, setState] = useState<StudioState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const [storySyncStatus, setStorySyncStatus] = useState<StudioContextValue["storySyncStatus"]>("checking");
  const [syncRetry, setSyncRetry] = useState(0);
  const [readRetry, setReadRetry] = useState(0);
  const retryStorySync = useCallback(() => {
    if (supabaseConnected) setSyncRetry(n => n + 1);
    else {
      setStorySyncStatus("checking");
      setReadRetry(n => n + 1);
    }
  }, [supabaseConnected]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const channel = window.sessionStorage.getItem("bps_channel_view");
        if (channel === "Advit" || channel === "Shuvashish" || channel === "ALL") setAdminViewFilter(channel);
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StudioState>;
          setState({
            ...EMPTY_STATE,
            ...parsed,
            strategy: { ...INITIAL_STUDIO_STATE.strategy, ...(parsed.strategy ?? {}) },
            settings: { ...INITIAL_STUDIO_STATE.settings, ...(parsed.settings ?? {}) },
          });
        } else {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(EMPTY_STATE));
        }
      } catch {
        // Fallback to initial state if storage is corrupted or unavailable
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!hydrated || !isAdmin) return;
    try { window.sessionStorage.setItem("bps_channel_view", adminViewFilter); }
    catch { /* Keep the in-memory selection when storage is unavailable. */ }
  }, [hydrated, isAdmin, adminViewFilter]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      queueMicrotask(() => setStorySyncStatus("error"));
    }
  }, [state, hydrated]);

  // Check Supabase connection and hydrate stories from cloud when configured
  useEffect(() => {
    if (!hydrated || !user) return;
    let cancelled = false;

    fetch("/api/supabase/status")
      .then((r) => { if (!r.ok) throw new Error("Connection check failed"); return r.json(); })
      .then(async (status: { connected?: boolean }) => {
        if (cancelled) return;
        if (!status?.connected) { setStorySyncStatus("local"); return; }
        const syncRes = await fetch("/api/studio/sync", { cache: "no-store" });
        if (cancelled) return;
        if (!syncRes.ok) throw new Error("Cloud read failed");
        const syncData = (await syncRes.json()) as {
          configured?: boolean;
          stories?: Story[] | null;
          blueprints?: BlueprintStory[] | null;
        };
        if (!cancelled && syncData?.configured && Array.isArray(syncData.stories)) {
          if (Array.isArray(syncData.blueprints)) {
            try { writeBlueprints(reconcile(syncData.blueprints, readBlueprints(), true)); }
            catch { setStorySyncStatus("error"); }
          }
          setState((prev) => ({
            ...prev,
            stories: reconcile(syncData.stories as Story[], prev.stories.filter(s => isAdmin || s.createdBy === currentUser)),
          }));
          // Enable cloud writes only after the first cloud read completes. This prevents
          // stale localStorage from overwriting the server copy during initial hydration.
          setSupabaseConnected(true);
        } else if (!cancelled) {
          setStorySyncStatus("error");
        }
      })
      .catch(() => {
        if (!cancelled) setStorySyncStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, user, isAdmin, currentUser, readRetry]);

  // Sync stories to Supabase when connected
  useEffect(() => {
    if (!hydrated || !supabaseConnected || !user) return;
    let cancelled = false;
    const changes = state.stories.filter(s => pending(s) && (isAdmin || s.createdBy === currentUser));
    if (!changes.length) {
      queueMicrotask(() => { if (!cancelled) setStorySyncStatus("saved"); });
      return () => { cancelled = true; };
    }
    queueMicrotask(() => { if (!cancelled) setStorySyncStatus("saving"); });
    const timer = setTimeout(() => {
      saveRows("stories", changes, () => cancelled).then(() => {
        if (!cancelled) setState(prev => ({ ...prev, stories: acknowledge(prev.stories, changes) }));
      })
        .catch((err) => {
          console.error("Studio stories sync error:", err);
          if (!cancelled) setStorySyncStatus("error");
        });
    }, 500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [state.stories, hydrated, supabaseConnected, user, isAdmin, currentUser, syncRetry]);

  const updateState = useCallback(
    (
      updater: (prev: StudioState) => StudioState,
      log?: { action: string; module: string; target: string }
    ) => {
      const revision = crypto.randomUUID();
      setState((prev) => {
        const result = updater(prev);
        const before = new Map(prev.stories.map(s => [s.id, s]));
        const next = result.stories === prev.stories ? result : {
          ...result, stories: result.stories.map(s => before.get(s.id) === s ? s : edited(s, revision)),
        };
        if (!log || next === prev) return next;
        const entry = {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          actor: currentUser,
          action: log.action,
          module: log.module,
          target: log.target,
          timestamp: new Date().toISOString(),
        };
        return {
          ...next,
          activity: [entry, ...next.activity].slice(0, 100),
        };
      });
    },
    [currentUser]
  );

  const logActivity = useCallback((action: string, module: string, target: string) => {
    setState((prev) => ({
      ...prev,
      activity: [
        {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          actor: currentUser,
          action,
          module,
          target,
          timestamp: new Date().toISOString(),
        },
        ...prev.activity,
      ].slice(0, 100),
    }));
  }, [currentUser]);

  const resetToSample = useCallback(() => {
    setState({ ...INITIAL_STUDIO_STATE, stories: INITIAL_STUDIO_STATE.stories.map(s => edited(s)) });
  }, []);

  const clearAllData = useCallback(() => {
    setState(EMPTY_STATE);
  }, []);

  const exportWorkspaceJson = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importWorkspaceJson = useCallback((jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr) as Partial<StudioState>;
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.stories)) {
        return { ok: false, error: "Invalid Beyond Pixels Studio backup file." };
      }
      setState({
        ...EMPTY_STATE,
        ...parsed,
        stories: parsed.stories.map(s => edited(s)),
        strategy: { ...INITIAL_STUDIO_STATE.strategy, ...(parsed.strategy ?? {}) },
        settings: { ...INITIAL_STUDIO_STATE.settings, ...(parsed.settings ?? {}) },
      });
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not parse JSON file." };
    }
  }, []);

  const activeRole = isAdmin ? "OWNER" : "EDITOR";
  const canEdit = true;
  const canManageTeam = isAdmin;

  const isVisibleToViewer = useCallback(
    (createdBy?: string) => {
      const owner = createdBy || "Yuvraj";
      if (!isAdmin) {
        return owner === currentUser;
      }
      // Yuvraj (Admin) sees BOTH Shuvashish and Advit when "Yuvraj" is selected
      if (adminViewFilter === "ALL" || adminViewFilter === "Yuvraj") return true;
      return owner === adminViewFilter;
    },
    [isAdmin, currentUser, adminViewFilter]
  );

  const isStoryCompleted = useCallback(
    (storyId: string) => {
      const story = state.stories.find((s) => s.id === storyId);
      if (story?.isCompleted) return true;
      const pub = state.publishing.find((p) => p.storyId === storyId);
      if (pub?.publishedStatus === "Published") return true;
      const proj = state.projects.find((p) => p.storyId === storyId);
      if (proj?.stage === "Complete") return true;
      const calEvents = state.calendar.filter((c) => c.relatedId === storyId);
      if (calEvents.length > 0 && calEvents.every((c) => c.status === "Done")) return true;
      return false;
    },
    [state.stories, state.publishing, state.projects, state.calendar]
  );

  const suggestNextSlotDate = useCallback(
    (format: VideoFormat, afterDateYMD?: string, owner?: string, excludeId?: string) => {
      const channel = isAdmin ? owner || (adminViewFilter === "Shuvashish" || adminViewFilter === "Advit" ? adminViewFilter : currentUser) : currentUser;
      return suggestChannelSlot(state.stories, format, channel, localDateKey(new Date()), afterDateYMD, excludeId);
    },
    [state.stories, isAdmin, adminViewFilter, currentUser]
  );

  const createCompletedStoryToCalendar = useCallback(
    (input: AutoScheduleStoryInput) => {
      const existing = state.stories.find((story) =>
        (isAdmin || (story.createdBy || "Yuvraj") === currentUser) &&
        ((input.existingStoryId && story.id === input.existingStoryId) || (input.blueprintId && story.blueprintId === input.blueprintId))
      );
      const storyId = existing?.id || (input.blueprintId ? `story-${input.blueprintId}` : uid("story"));
      const code = existing?.code || input.code || `BP-${String(state.stories.length + 1).padStart(3, "0")}`;
      const now = new Date().toISOString();
      const owner = isAdmin && input.createdBy ? input.createdBy : currentUser;
      const targetDate = input.scheduledDate || suggestNextSlotDate(input.format, undefined, owner, existing?.id);

      const newStory: Story = {
        id: storyId,
        blueprintId: input.blueprintId,
        code,
        title: input.title.trim(),
        pillar: "What If?",
        format: input.format,
        logline: input.notes.trim(),
        centralQuestion: "",
        targetAudience: state.strategy.targetAudience,
        intendedTakeaway: "",
        makeByDate: targetDate,
        uploadDate: targetDate,
        shortsPlanned: input.format === "Short" ? 1 : 0,
        isCompleted: false,
        productionStep: 1,
        createdBy: owner,
        researchSourceIds: [],
        fullScript: input.notes.trim(),
        scenes: [
          {
            id: uid("sc"),
            sceneNumber: 1,
            durationSeconds: input.format === "Short" ? 45 : 360,
            narration: input.notes.trim(),
            visualDirection: "",
            camera: "",
            audio: "",
            status: "Approved",
          },
        ],
        visualDirectionNotes: input.notes.trim(),
        blenderCgiRequirements: "",
        soundMusicDirection: "",
        aiVoiceInstructions: state.strategy.voiceStyle,
        productionNotes: "",
        approvalStatus: "Approved",
        versions: [],
        createdAt: now,
        updatedAt: now,
      };

      const calEvent = {
        id: uid("cal"),
        title: input.title.trim(),
        date: targetDate,
        type: "Publishing Date" as const,
        format: input.format,
        pillar: "What If?" as const,
        status: "Planned" as const,
        relatedId: storyId,
        createdBy: owner,
      };

      updateState(
        (prev) => applyScheduledStory(prev, newStory, calEvent, isAdmin, currentUser),
        {
          action: `Scheduled ${input.format} "${newStory.title}" on ${targetDate}`,
          module: "New Story",
          target: code,
        }
      );

      return { storyId, date: targetDate, code };
    },
    [currentUser, isAdmin, state.stories, state.strategy.targetAudience, state.strategy.voiceStyle, suggestNextSlotDate, updateState]
  );

  const addIdeaWithCalendar = useCallback(
    (input: QuickIdeaInput) => {
      const storyId = uid("story");
      const projId = uid("proj");
      const code = `BP-${String(state.stories.length + 1).padStart(3, "0")}`;
      const now = new Date().toISOString();

      const newStory: Story = {
        id: storyId,
        code,
        title: input.title.trim(),
        pillar: input.pillar,
        format: input.format,
        logline: input.howToMake.trim(),
        centralQuestion: "",
        targetAudience: state.strategy.targetAudience,
        intendedTakeaway: "",
        makeByDate: input.makeByDate,
        uploadDate: input.uploadDate,
        shortsPlanned: input.shortsPlanned,
        isCompleted: false,
        createdBy: currentUser,
        researchSourceIds: [],
        fullScript: "",
        scenes: [
          {
            id: uid("sc"),
            sceneNumber: 1,
            durationSeconds: 40,
            narration: "",
            visualDirection: input.howToMake.trim(),
            camera: "",
            audio: "",
            status: "Planned",
          },
        ],
        visualDirectionNotes: input.howToMake.trim(),
        blenderCgiRequirements: "",
        soundMusicDirection: "",
        aiVoiceInstructions: state.strategy.voiceStyle,
        productionNotes: "",
        approvalStatus: "Draft",
        versions: [],
        createdAt: now,
        updatedAt: now,
      };

      const makeEvent = {
        id: uid("cal"),
        title: `Make: ${input.title.trim()}`,
        date: input.makeByDate,
        type: "Production Milestone" as const,
        format: input.format,
        pillar: input.pillar,
        status: "Planned" as const,
        relatedId: storyId,
        createdBy: currentUser,
      };

      const uploadEvent = {
        id: uid("cal"),
        title: `Upload: ${input.title.trim()}`,
        date: input.uploadDate,
        type: "Publishing Date" as const,
        format: input.format,
        pillar: input.pillar,
        status: "Planned" as const,
        relatedId: storyId,
        createdBy: currentUser,
      };

      const newProject = {
        id: projId,
        episodeId: code,
        title: input.title.trim(),
        storyId,
        format: input.format,
        pillar: input.pillar,
        stage: "Pre-production" as const,
        dueDate: input.makeByDate,
        tasks: [
          {
            id: uid("task"),
            title: "Write Hinglish script & scenes",
            assignee: state.settings.ownerName,
            dueDate: input.makeByDate,
            completed: false,
          },
          {
            id: uid("task"),
            title: "Render 3D scenes & edit video",
            assignee: state.settings.ownerName,
            dueDate: input.uploadDate,
            completed: false,
          },
        ],
        notes: input.howToMake.trim(),
        linkedAssetIds: [],
        approvalHistory: [],
        updatedAt: now,
      };

      updateState(
        (prev) => ({
          ...prev,
          stories: [newStory, ...prev.stories],
          projects: [newProject, ...prev.projects],
          calendar: [makeEvent, uploadEvent, ...prev.calendar],
        }),
        { action: `Added idea "${newStory.title}" to Dashboard & Calendar`, module: "Dashboard", target: code }
      );

      return storyId;
    },
    [state.stories.length, state.strategy.targetAudience, state.strategy.voiceStyle, state.settings.ownerName, currentUser, updateState]
  );

  const setEpisodeCompleted = useCallback(
    (storyId: string, completed: boolean) => {
      updateState((prev) => {
        const story = prev.stories.find((item) => item.id === storyId);
        return applyStoryProgress(prev, storyId, completed ? 6 : Math.min(story?.productionStep ?? 1, 5), isAdmin, currentUser, new Date().toISOString());
      }, { action: completed ? "Marked episode as Completed / Uploaded" : "Reopened episode to Upcoming", module: "Dashboard", target: storyId });
    },
    [updateState, isAdmin, currentUser]
  );

  const setStoryProductionStep = useCallback(
    (storyId: string, step: number) => {
      updateState((prev) => applyStoryProgress(prev, storyId, step, isAdmin, currentUser, new Date().toISOString()),
        { action: `Updated production step to ${step}/6`, module: "Story Pipeline", target: storyId });
    },
    [updateState, isAdmin, currentUser]
  );

  const deleteStory = useCallback(
    (storyId: string) => {
      const target = state.stories.find((s) => s.id === storyId);
      if (target && !isAdmin && target.createdBy && target.createdBy !== currentUser) {
        return;
      }

      updateState(
        (prev) => ({
          ...prev,
          stories: prev.stories.filter((s) => s.id !== storyId),
          calendar: prev.calendar.filter((c) => c.relatedId !== storyId),
          projects: prev.projects.filter((p) => p.storyId !== storyId),
          publishing: prev.publishing.filter((pub) => pub.storyId !== storyId),
        }),
        {
          action: `Deleted story ${target?.title || storyId}`,
          module: "Stories",
          target: storyId,
        }
      );

      if (supabaseConnected) {
        fetch("/api/studio/sync", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storyId }),
        }).catch(() => {});
      }
    },
    [state.stories, isAdmin, currentUser, updateState, supabaseConnected]
  );

  const contextValue = useMemo<StudioContextValue>(
    () => ({
      state,
      hydrated,
      updateState,
      logActivity,
      addIdeaWithCalendar,
      suggestNextSlotDate,
      createCompletedStoryToCalendar,
      setEpisodeCompleted,
      setStoryProductionStep,
      deleteStory,
      isStoryCompleted,
      resetToSample,
      clearAllData,
      importWorkspaceJson,
      exportWorkspaceJson,
      canEdit,
      canManageTeam,
      activeRole,
      currentUser,
      isAdmin,
      adminViewFilter,
      setAdminViewFilter,
      isVisibleToViewer,
      supabaseConnected,
      storySyncStatus,
      retryStorySync,
    }),
    [
      state,
      hydrated,
      updateState,
      logActivity,
      addIdeaWithCalendar,
      suggestNextSlotDate,
      createCompletedStoryToCalendar,
      setEpisodeCompleted,
      setStoryProductionStep,
      deleteStory,
      isStoryCompleted,
      resetToSample,
      clearAllData,
      importWorkspaceJson,
      exportWorkspaceJson,
      canEdit,
      canManageTeam,
      activeRole,
      currentUser,
      isAdmin,
      adminViewFilter,
      setAdminViewFilter,
      isVisibleToViewer,
      supabaseConnected,
      storySyncStatus,
      retryStorySync,
    ]
  );

  return (
    <StudioContext.Provider value={contextValue}>
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error("useStudio must be used inside StudioProvider");
  }
  return ctx;
}

export function uid(prefix = "id") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
