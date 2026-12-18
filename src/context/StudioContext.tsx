"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { ContentPillar, Story, StudioState, UserRole, VideoFormat } from "@/types/studio";
import { INITIAL_STUDIO_STATE } from "@/data/sampleData";

const STORAGE_KEY = "beyond_pixels_studio_v1";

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
}

interface StudioContextValue {
  state: StudioState;
  hydrated: boolean;
  updateState: (updater: (prev: StudioState) => StudioState, log?: { action: string; module: string; target: string }) => void;
  logActivity: (action: string, module: string, target: string) => void;
  addIdeaWithCalendar: (input: QuickIdeaInput) => string;
  suggestNextSlotDate: (format: VideoFormat, afterDateYMD?: string) => string;
  createCompletedStoryToCalendar: (input: AutoScheduleStoryInput) => { storyId: string; date: string };
  setEpisodeCompleted: (storyId: string, completed: boolean) => void;
  isStoryCompleted: (storyId: string) => boolean;
  resetToSample: () => void;
  clearAllData: () => void;
  importWorkspaceJson: (jsonStr: string) => { ok: boolean; error?: string };
  exportWorkspaceJson: () => string;
  canEdit: boolean;
  canManageTeam: boolean;
  activeRole: UserRole;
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
  const [state, setState] = useState<StudioState>(INITIAL_STUDIO_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StudioState>;
          setState({
            ...INITIAL_STUDIO_STATE,
            ...parsed,
            strategy: { ...INITIAL_STUDIO_STATE.strategy, ...(parsed.strategy ?? {}) },
            settings: { ...INITIAL_STUDIO_STATE.settings, ...(parsed.settings ?? {}) },
          });
        } else {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STUDIO_STATE));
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
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Handle quota exceeded gracefully
    }
  }, [state, hydrated]);

  const updateState = useCallback(
    (
      updater: (prev: StudioState) => StudioState,
      log?: { action: string; module: string; target: string }
    ) => {
      setState((prev) => {
        const next = updater(prev);
        if (!log) return next;
        const entry = {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          action: log.action,
          module: log.module,
          target: log.target,
          timestamp: new Date().toISOString(),
        };
        return {
          ...next,
          activity: [entry, ...next.activity].slice(0, 40),
        };
      });
    },
    []
  );

  const logActivity = useCallback((action: string, module: string, target: string) => {
    setState((prev) => ({
      ...prev,
      activity: [
        {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          action,
          module,
          target,
          timestamp: new Date().toISOString(),
        },
        ...prev.activity,
      ].slice(0, 40),
    }));
  }, []);

  const resetToSample = useCallback(() => {
    setState(INITIAL_STUDIO_STATE);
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
        strategy: { ...INITIAL_STUDIO_STATE.strategy, ...(parsed.strategy ?? {}) },
        settings: { ...INITIAL_STUDIO_STATE.settings, ...(parsed.settings ?? {}) },
      });
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not parse JSON file." };
    }
  }, []);

  const activeRole = state.settings.activeRole ?? "OWNER";
  const canEdit = activeRole !== "VIEWER";
  const canManageTeam = activeRole === "OWNER" || activeRole === "ADMIN";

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
    (format: VideoFormat, afterDateYMD?: string) => {
      const toYMD = (d: Date) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
      };

      const getWeekKey = (d: Date) => {
        const start = new Date(d);
        start.setDate(d.getDate() - d.getDay()); // Sunday start
        return toYMD(start);
      };

      const activeStories = state.stories.filter((s) => !isStoryCompleted(s.id));
      const shortLimit = 3;
      const longLimit = 1;

      // Shorts -> Mon(1), Wed(3), Fri(5); Long -> Sun(0), Tue(2), Thu(4), Sat(6) (never Mon/Wed/Fri)
      const preferredDays = format === "Short" ? [1, 3, 5] : [0, 2, 4, 6];

      const startBase = new Date();
      startBase.setHours(0, 0, 0, 0);
      if (afterDateYMD) {
        const [ay, am, ad] = afterDateYMD.split("-").map(Number);
        if (ay && am && ad) {
          const afterDt = new Date(ay, am - 1, ad + 1);
          if (afterDt > startBase) {
            startBase.setTime(afterDt.getTime());
          }
        }
      }

      // First pass: look for preferred days in weeks with available capacity
      for (let offset = 0; offset < 90; offset++) {
        const cand = new Date(startBase);
        cand.setDate(startBase.getDate() + offset);
        const ymd = toYMD(cand);
        const wk = getWeekKey(cand);

        const sameFormatInWeek = activeStories.filter((s) => {
          if (s.format !== format || !s.uploadDate) return false;
          const [y, m, d] = s.uploadDate.split("-").map(Number);
          return getWeekKey(new Date(y, m - 1, d)) === wk;
        });

        const limit = format === "Short" ? shortLimit : longLimit;
        if (sameFormatInWeek.length >= limit) continue;

        const sameFormatOnDay = sameFormatInWeek.some((s) => s.uploadDate === ymd);
        if (sameFormatOnDay) continue;

        if (preferredDays.includes(cand.getDay())) {
          return ymd;
        }
      }

      // Fallback: first open day in any week with capacity
      for (let offset = 0; offset < 90; offset++) {
        const cand = new Date(startBase);
        cand.setDate(startBase.getDate() + offset);
        const ymd = toYMD(cand);
        const wk = getWeekKey(cand);
        const sameFormatInWeek = activeStories.filter((s) => {
          if (s.format !== format || !s.uploadDate) return false;
          const [y, m, d] = s.uploadDate.split("-").map(Number);
          return getWeekKey(new Date(y, m - 1, d)) === wk;
        });
        const limit = format === "Short" ? shortLimit : longLimit;
        if (sameFormatInWeek.length < limit && !sameFormatInWeek.some((s) => s.uploadDate === ymd)) {
          return ymd;
        }
      }

      return toYMD(startBase);
    },
    [state.stories, isStoryCompleted]
  );

  const createCompletedStoryToCalendar = useCallback(
    (input: AutoScheduleStoryInput) => {
      const targetDate = input.scheduledDate || suggestNextSlotDate(input.format);
      const storyId = uid("story");
      const code = `BP-${String(state.stories.length + 1).padStart(3, "0")}`;
      const now = new Date().toISOString();

      const newStory: Story = {
        id: storyId,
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
      };

      updateState(
        (prev) => ({
          ...prev,
          stories: [newStory, ...prev.stories],
          calendar: [calEvent, ...prev.calendar],
        }),
        {
          action: `Scheduled ${input.format} "${newStory.title}" on ${targetDate}`,
          module: "New Story",
          target: code,
        }
      );

      return { storyId, date: targetDate };
    },
    [state.stories.length, state.strategy.targetAudience, state.strategy.voiceStyle, suggestNextSlotDate, updateState]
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
    [state.stories.length, state.strategy.targetAudience, state.strategy.voiceStyle, state.settings.ownerName, updateState]
  );

  const setEpisodeCompleted = useCallback(
    (storyId: string, completed: boolean) => {
      updateState(
        (prev) => ({
          ...prev,
          stories: prev.stories.map((s) =>
            s.id === storyId ? { ...s, isCompleted: completed, updatedAt: new Date().toISOString() } : s
          ),
          calendar: prev.calendar.map((c) =>
            c.relatedId === storyId ? { ...c, status: completed ? "Done" : "Planned" } : c
          ),
          projects: prev.projects.map((p) =>
            p.storyId === storyId
              ? { ...p, stage: completed ? "Complete" : "Pre-production", updatedAt: new Date().toISOString() }
              : p
          ),
          publishing: prev.publishing.map((pub) =>
            pub.storyId === storyId
              ? { ...pub, publishedStatus: completed ? "Published" : "Draft", updatedAt: new Date().toISOString() }
              : pub
          ),
        }),
        {
          action: completed ? "Marked episode as Completed / Uploaded" : "Reopened episode to Upcoming",
          module: "Dashboard",
          target: storyId,
        }
      );
    },
    [updateState]
  );

  return (
    <StudioContext.Provider
      value={{
        state,
        hydrated,
        updateState,
        logActivity,
        addIdeaWithCalendar,
        suggestNextSlotDate,
        createCompletedStoryToCalendar,
        setEpisodeCompleted,
        isStoryCompleted,
        resetToSample,
        clearAllData,
        importWorkspaceJson,
        exportWorkspaceJson,
        canEdit,
        canManageTeam,
        activeRole,
      }}
    >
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
