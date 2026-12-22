"use client";

import { StudioImage } from "@/components/StudioImage";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Video,
  Link2,
  Unlink,
  RefreshCw,
  TrendingUp,
  Eye,
  Film,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Search,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import { FORMAT_COLOR_THEMES, getFormatTheme } from "@/lib/formatColors";
import { scoreYouTubeSeo } from "@/lib/youtubeSeo";
import { BlueprintStory } from "@/types/blueprint";
import { findBlueprintForStory, readBlueprints } from "@/lib/blueprintStorage";
import { VideoFormat } from "@/types/studio";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { CountUp } from "@/components/reactbits";

interface ChannelInfo {
  id: string;
  title: string;
  handle: string;
  avatar: string;
  subscribers: string;
  views: string;
  videos: string;
}

interface YTVideo {
  id: string;
  title: string;
  description: string;
  tags: string[];
  thumbnail: string;
  publishedAt: string;
  categoryId: string;
  privacyStatus: "public" | "unlisted" | "private";
  views: number;
  likes: number;
  comments: number;
  duration: string;
}

interface UnifiedVideoCard {
  routeId: string;
  source: "youtube" | "queue";
  title: string;
  format: VideoFormat;
  thumbnail: string;
  publishedLabel: string;
  views: number;
  likes: number;
  comments: number;
  privacyStatus?: string;
  seoScore: number;
  grade: string;
  rank: number;
}

function getScoreBadgeClasses(score: number) {
  if (score >= 80) {
    return "border-[#16A34A]/40 bg-[#16A34A]/12 text-[#16A34A] dark:text-emerald-300";
  }
  if (score >= 60) {
    return "border-orange-500/40 bg-orange-500/12 text-orange-600 dark:text-orange-300";
  }
  return "border-[#DC2626]/40 bg-[#DC2626]/12 text-[#DC2626] dark:text-rose-300";
}

export default function YouTubeAnalysisPage() {
  const { hydrated, isAdmin, currentUser, adminViewFilter, setAdminViewFilter } = useStudio();
  const owner = isAdmin ? adminViewFilter : currentUser;
  useEffect(() => {
    if (!hydrated || !isAdmin) return;
    const url = new URL(window.location.href);
    const connected = url.searchParams.get("owner");
    if (url.searchParams.get("yt_connected") === "1" && (connected === "Shuvashish" || connected === "Advit")) {
      setAdminViewFilter(connected);
      url.searchParams.delete("owner");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [hydrated, isAdmin, setAdminViewFilter]);
  if (!hydrated) return null;
  if (owner !== "Advit" && owner !== "Shuvashish") {
    return <div className="p-5"><h1 className="text-xl font-bold">YouTube Analysis</h1>
      <p>Choose a channel from the workspace menu to see its videos.</p></div>;
  }
  return <ChannelAnalysis key={owner} activeChannelOwner={owner} />;
}

function ChannelAnalysis({ activeChannelOwner }: { activeChannelOwner: "Shuvashish" | "Advit" }) {
  const { state, hydrated, isAdmin, isStoryCompleted, setAdminViewFilter } = useStudio();
  const videoRequest = useRef<AbortController | null>(null);

  const [ytConfigured, setYtConfigured] = useState(false);
  const [channelStatuses, setChannelStatuses] = useState<
    Record<"Shuvashish" | "Advit", { connected: boolean; channel: ChannelInfo | null }>
  >({
    Shuvashish: { connected: false, channel: null },
    Advit: { connected: false, channel: null },
  });
  const ytConnected = channelStatuses[activeChannelOwner].connected;
  const channel = channelStatuses[activeChannelOwner].channel;
  const [ytVideos, setYtVideos] = useState<YTVideo[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoLookup, setVideoLookup] = useState("");
  const [filter, setFilter] = useState<"ALL" | "Short" | "Long-form" | "NEEDS_SEO">("ALL");
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Editable custom names for YouTube Channel 1 (Shuvashish) & YouTube Channel 2 (Advit)
  const CHANNEL_LABELS_KEY = "bps_yt_channel_labels_v1";
  const [channelLabels, setChannelLabels] = useState<Record<"Shuvashish" | "Advit", string>>({
    Shuvashish: "YouTube Channel 1",
    Advit: "YouTube Channel 2",
  });
  const [editingLabelOwner, setEditingLabelOwner] = useState<"Shuvashish" | "Advit" | null>(null);
  const [editingLabelDraft, setEditingLabelDraft] = useState("");

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = window.localStorage.getItem(CHANNEL_LABELS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Record<"Shuvashish" | "Advit", string>>;
          setChannelLabels((prev) => ({
            Shuvashish: parsed.Shuvashish?.trim() || prev.Shuvashish,
            Advit: parsed.Advit?.trim() || prev.Advit,
          }));
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveChannelLabel = (owner: "Shuvashish" | "Advit") => {
    const clean = editingLabelDraft.trim();
    if (!clean) {
      setEditingLabelOwner(null);
      return;
    }
    setChannelLabels((prev) => {
      const next = { ...prev, [owner]: clean };
      try {
        window.localStorage.setItem(CHANNEL_LABELS_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    setEditingLabelOwner(null);
  };

  const activeChannelName = channelLabels[activeChannelOwner];

  const carouselRef = useRef<HTMLDivElement | null>(null);

  const fetchChannelVideos = useCallback(async (specific?: string) => {
    videoRequest.current?.abort();
    const controller = new AbortController();
    videoRequest.current = controller;
    const { signal } = controller;
    setLoadingVideos(true);
    try {
      const params = new URLSearchParams({ owner: activeChannelOwner });
      if (specific) params.set("video", specific);
      const res = await fetch("/api/youtube/videos?" + params, { cache: "no-store", signal });
      const data = await res.json();
      if (signal.aborted) return;
      if (!res.ok || !data.ok || !Array.isArray(data.videos)) {
        setFeedback({ ok: false, msg: data.error || "Could not load videos." });
        return;
      }
      setYtVideos(data.videos);
    } catch {
      if (!signal.aborted) setFeedback({ ok: false, msg: "Failed to load YouTube videos." });
    } finally {
      if (!signal.aborted) setLoadingVideos(false);
    }
  }, [activeChannelOwner]);

  const loadYouTubeStatus = useCallback(async (ownerToLoad: "Shuvashish" | "Advit", signal: AbortSignal) => {
    try {
      const statusUrl = isAdmin
        ? "/api/youtube/status?owner=ALL"
        : `/api/youtube/status?owner=${encodeURIComponent(ownerToLoad)}`;
      const res = await fetch(statusUrl, { cache: "no-store", signal });
      const data = await res.json();
      if (signal.aborted) return;
      if (!res.ok) throw new Error("Channel status unavailable");
      setYtConfigured(Boolean(data.configured));

      const nextStatuses = {
        Shuvashish: {
          connected: Boolean(data.channels?.Shuvashish?.connected),
          channel: data.channels?.Shuvashish?.channel ?? null,
        },
        Advit: {
          connected: Boolean(data.channels?.Advit?.connected),
          channel: data.channels?.Advit?.channel ?? null,
        },
      };
      setChannelStatuses(nextStatuses);

      if (nextStatuses[ownerToLoad].connected) {
        await fetchChannelVideos();
      } else {
        setYtVideos([]);
      }
    } catch {
      if (!signal.aborted) setFeedback({ ok: false, msg: "Unable to load YouTube channel status." });
    }
  }, [isAdmin, fetchChannelVideos]);
  useEffect(() => {
    if (!hydrated) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      void loadYouTubeStatus(activeChannelOwner, controller.signal);
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("yt_connected") === "1") {
          const ownerParam = params.get("owner");
          const url = new URL(window.location.href);
          url.searchParams.delete("yt_connected");
          window.history.replaceState(window.history.state, "", url);
          setFeedback({
            ok: true,
            msg: `${ownerParam || activeChannelOwner}'s YouTube channel connected!`,
          });
        } else if (params.get("yt_error") === "not_configured") {
          setFeedback({
            ok: false,
            msg: "Add YOUTUBE_CLIENT_ID & YOUTUBE_CLIENT_SECRET in .env.local to connect YouTube channels.",
          });
        } else if (params.get("yt_error") === "forbidden") {
          setFeedback({
            ok: false,
            msg: "You can only connect and manage your own YouTube channel.",
          });
        }
      }
    });
    return () => {
      controller.abort();
      videoRequest.current?.abort();
    };
  }, [hydrated, activeChannelOwner, loadYouTubeStatus]);

  // Build unified cards (live YouTube uploads when connected; Studio Queue fallback otherwise)
  const unifiedVideos = useMemo<UnifiedVideoCard[]>(() => {
    let cards: Omit<UnifiedVideoCard, "rank">[] = [];

    if (ytConnected && ytVideos.length > 0) {
      cards = ytVideos.map((v) => {
        const format: VideoFormat =
          v.title.toLowerCase().includes("#shorts") ||
          v.description.toLowerCase().includes("#shorts")
            ? "Short"
            : "Long-form";
        const seo = scoreYouTubeSeo({
          title: v.title,
          description: v.description,
          tags: v.tags,
          format,
        });
        return {
          routeId: `yt_${v.id}`,
          source: "youtube",
          title: v.title,
          format,
          thumbnail: v.thumbnail,
          publishedLabel: v.publishedAt ? v.publishedAt.slice(0, 10) : "Uploaded",
          views: v.views,
          likes: v.likes,
          comments: v.comments,
          privacyStatus: v.privacyStatus,
          seoScore: seo.totalScore,
          grade: seo.grade,
        };
      });
    } else if (hydrated) {
      let bps: BlueprintStory[] = [];
      if (typeof window !== "undefined") {
        try {
          bps = readBlueprints();
        } catch {
          // ignore
        }
      }

      const visibleStories = state.stories.filter(
        (s) => s.createdBy === activeChannelOwner || (!s.createdBy && activeChannelOwner === "Shuvashish")
      );
      cards = visibleStories.map((st) => {
        const bp = findBlueprintForStory(bps, st);
        const title = bp?.publishing.videoTitle || st.title;
        const description = bp?.publishing.description || st.logline || "";
        const tags = (bp?.publishing.tags || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        const seo = scoreYouTubeSeo({
          title,
          description,
          tags,
          format: st.format,
        });
        return {
          routeId: `story_${st.id}`,
          source: "queue",
          title,
          format: st.format,
          thumbnail: bp?.publishing.thumbnailDataUrl || "",
          publishedLabel: isStoryCompleted(st.id)
            ? "Completed"
            : st.uploadDate || "Scheduled",
          views: 0,
          likes: 0,
          comments: 0,
          privacyStatus: isStoryCompleted(st.id) ? "uploaded" : "queue",
          seoScore: seo.totalScore,
          grade: seo.grade,
        };
      });
    }

    // Rank by views first (if live YT), then SEO score
    const sorted = [...cards].sort((a, b) =>
      b.views !== a.views ? b.views - a.views : b.seoScore - a.seoScore
    );
    return sorted.map((c, idx) => ({ ...c, rank: idx + 1 }));
  }, [ytConnected, ytVideos, hydrated, state.stories, activeChannelOwner, isStoryCompleted]);

  const stats = useMemo(() => {
    const total = unifiedVideos.length;
    const shorts = unifiedVideos.filter((v) => v.format === "Short");
    const longs = unifiedVideos.filter((v) => v.format === "Long-form");
    const needsSeo = unifiedVideos.filter((v) => v.seoScore < 70).length;
    const avgScore = total
      ? Math.round(unifiedVideos.reduce((acc, v) => acc + v.seoScore, 0) / total)
      : 0;
    const avgShortScore = shorts.length
      ? Math.round(shorts.reduce((a, v) => a + v.seoScore, 0) / shorts.length)
      : 0;
    const avgLongScore = longs.length
      ? Math.round(longs.reduce((a, v) => a + v.seoScore, 0) / longs.length)
      : 0;
    const avgShortViews = shorts.length
      ? Math.round(shorts.reduce((a, v) => a + v.views, 0) / shorts.length)
      : 0;
    const avgLongViews = longs.length
      ? Math.round(longs.reduce((a, v) => a + v.views, 0) / longs.length)
      : 0;
    return {
      total,
      shortsCount: shorts.length,
      longsCount: longs.length,
      needsSeo,
      avgScore,
      avgShortScore,
      avgLongScore,
      avgShortViews,
      avgLongViews,
    };
  }, [unifiedVideos]);

  const filteredVideos = useMemo(() => {
    if (filter === "Short") return unifiedVideos.filter((v) => v.format === "Short");
    if (filter === "Long-form") return unifiedVideos.filter((v) => v.format === "Long-form");
    if (filter === "NEEDS_SEO") return unifiedVideos.filter((v) => v.seoScore < 70);
    return unifiedVideos;
  }, [unifiedVideos, filter]);

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`YouTube Analysis — ${activeChannelName}`}
        subtitle={
          isAdmin
            ? `Admin view: switch between ${channelLabels.Shuvashish} and ${channelLabels.Advit}.`
            : `Dedicated YouTube SEO overview & ranking carousel for ${activeChannelName}.`
        }
        actions={
          ytConnected ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fetchChannelVideos()}
                disabled={loadingVideos}
                className={secondaryBtnClass + " min-h-[40px] px-4 text-xs"}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingVideos ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/youtube/disconnect", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ owner: activeChannelOwner }),
                  });
                  if (!res.ok) {
                    setFeedback({ ok: false, msg: "Could not disconnect this channel." });
                    return;
                  }
                  videoRequest.current?.abort();
                  setLoadingVideos(false);
                  setChannelStatuses((prev) => ({
                    ...prev,
                    [activeChannelOwner]: { connected: false, channel: null },
                  }));
                  setYtVideos([]);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#DC2626]/30 bg-[#DC2626]/8 px-4 text-xs font-semibold text-[#DC2626]"
              >
                <Unlink className="h-3.5 w-3.5" />
                Disconnect
              </button>
            </div>
          ) : (
            <a
              href={`/api/youtube/auth?owner=${encodeURIComponent(activeChannelOwner)}`}
              className={primaryBtnClass + " w-full sm:w-auto justify-center min-h-[44px] px-5 text-xs"}
            >
              <Link2 className="h-4 w-4" />
              Connect {activeChannelName}
            </a>
          )
        }
      />

      {/* Admin Only: Dual YouTube Channel Switcher with Inline Rename */}
      {isAdmin && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(["Shuvashish", "Advit"] as const).map((ownerName) => {
            const active = activeChannelOwner === ownerName;
            const st = channelStatuses[ownerName];
            const isEditing = editingLabelOwner === ownerName;
            return (
              <div
                key={ownerName}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isEditing) return;
                  setAdminViewFilter(ownerName);
                  setFeedback(null);
                }}
                onKeyDown={(e) => {
                  if (isEditing) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setAdminViewFilter(ownerName);
                    setFeedback(null);
                  }
                }}
                className={`flex items-center justify-between gap-3 rounded-[20px] border px-4 py-3 text-left transition cursor-pointer ${
                  active
                    ? "border-[#2563EB] bg-[#2563EB]/10 ring-2 ring-[#2563EB]/25"
                    : "border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[#2563EB]/40"
                }`}
              >
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        className={inputClass + " min-h-[34px] py-1 px-2.5 text-xs font-bold"}
                        value={editingLabelDraft}
                        onChange={(e) => setEditingLabelDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveChannelLabel(ownerName);
                          if (e.key === "Escape") setEditingLabelOwner(null);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => saveChannelLabel(ownerName)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white"
                        aria-label="Save channel name"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLabelOwner(null)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-muted)]"
                        aria-label="Cancel rename"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="font-heading text-sm font-bold text-[var(--text-primary)] truncate">
                        {channelLabels[ownerName]}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingLabelOwner(ownerName);
                          setEditingLabelDraft(channelLabels[ownerName]);
                        }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[#2563EB]"
                        aria-label={`Rename ${channelLabels[ownerName]}`}
                        title="Rename channel"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                    {st.connected && st.channel
                      ? `${st.channel.title} · ${Number(st.channel.videos).toLocaleString()} videos`
                      : `Assigned: ${ownerName} · Studio Queue`}
                  </div>
                </div>
                <Badge variant={st.connected ? "green" : active ? "blue" : "default"}>
                  {st.connected ? "Connected" : active ? "Active" : "Switch"}
                </Badge>
              </div>
            );
          })}
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.ok
              ? "border-[#16A34A]/40 bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300"
              : "border-[#DC2626]/40 bg-[#DC2626]/10 text-[#DC2626] dark:text-rose-300"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* 1. TOP HERO: Complete Channel Score & Stats */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`flex h-20 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border-2 px-2 text-center font-mono ${getScoreBadgeClasses(
                stats.avgScore
              )}`}
            >
              <span className="text-3xl font-extrabold leading-none tabular-nums">
                <CountUp to={stats.avgScore} />
              </span>
              <span className="mt-1.5 text-[9px] font-bold uppercase leading-tight tracking-wider">
                Channel Score
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-heading text-lg font-extrabold text-[var(--text-primary)] truncate">
                  {ytConnected && channel ? channel.title : "Beyond Pixels Studio"}
                </span>
                <Badge variant={ytConnected ? "green" : ytConfigured ? "blue" : "amber"}>
                  {ytConnected ? "YouTube Connected" : ytConfigured ? "OAuth Ready" : "Studio Queue Mode"}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                {ytConnected && channel
                  ? `${channel.handle ? `${channel.handle} · ` : ""}${Number(
                      channel.subscribers
                    ).toLocaleString()} subscribers · ${Number(channel.views).toLocaleString()} total views`
                  : "Showing your Studio Queue videos. Connect YouTube OAuth in .env.local to pull live uploaded channel videos."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="flex flex-col justify-center rounded-2xl border border-[var(--border-card)] bg-[var(--bg-elevated)] px-4 py-3 min-w-[96px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Uploaded
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                <CountUp to={stats.total} />
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-orange-500/35 bg-orange-500/8 px-4 py-3 min-w-[96px]">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${FORMAT_COLOR_THEMES.Short.accentTextClass}`}>
                Shorts
              </div>
              <div className={`mt-1 font-mono text-2xl font-extrabold leading-none tabular-nums ${FORMAT_COLOR_THEMES.Short.accentTextClass}`}>
                <CountUp to={stats.shortsCount} />
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-[#7C3AED]/35 bg-[#7C3AED]/8 px-4 py-3 min-w-[96px]">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${FORMAT_COLOR_THEMES["Long-form"].accentTextClass}`}>
                Long Videos
              </div>
              <div className={`mt-1 font-mono text-2xl font-extrabold leading-none tabular-nums ${FORMAT_COLOR_THEMES["Long-form"].accentTextClass}`}>
                <CountUp to={stats.longsCount} />
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl border border-[#DC2626]/30 bg-[#DC2626]/8 px-4 py-3 min-w-[96px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#DC2626]">
                Needs SEO
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold leading-none tabular-nums text-[#DC2626]">
                <CountUp to={stats.needsSeo} />
              </div>
            </div>
          </div>
        </div>

        {/* Short vs Long Performance Comparison Strip */}
        <div className="grid gap-3 sm:grid-cols-2 border-t border-[var(--border-card)] pt-3.5">
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-orange-500/30 bg-orange-500/[0.05] px-4 py-2.5 text-xs">
            <span className={`inline-flex items-center gap-1.5 font-bold ${FORMAT_COLOR_THEMES.Short.accentTextClass}`}>
              <Smartphone className="h-3.5 w-3.5" /> Shorts Avg
            </span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              Score {stats.avgShortScore}/100 · {stats.avgShortViews.toLocaleString()} avg views
            </span>
          </div>
          <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#7C3AED]/30 bg-[#7C3AED]/[0.05] px-4 py-2.5 text-xs">
            <span className={`inline-flex items-center gap-1.5 font-bold ${FORMAT_COLOR_THEMES["Long-form"].accentTextClass}`}>
              <Film className="h-3.5 w-3.5" /> Long Video Avg
            </span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              Score {stats.avgLongScore}/100 · {stats.avgLongViews.toLocaleString()} avg views
            </span>
          </div>
        </div>
      </Card>

      {/* 2. HORIZONTAL SCROLLABLE RANKING CAROUSEL */}
      {unifiedVideos.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-heading text-sm font-bold text-[var(--text-primary)]">
              <TrendingUp className="h-4 w-4 text-[#2563EB]" />
              Video Ranking Carousel
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                className={secondaryBtnClass + " min-h-[34px] px-2.5"}
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                className={secondaryBtnClass + " min-h-[34px] px-2.5"}
                aria-label="Scroll right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            className="flex gap-3 overflow-x-auto touch-pan-x -mx-1 px-1 pb-2 snap-x snap-mandatory scroll-smooth"
          >
            {unifiedVideos.map((v) => {
              const theme = getFormatTheme(v.format);
              return (
                <Link
                  key={v.routeId}
                  href={`/youtube-analysis/${encodeURIComponent(v.routeId)}?owner=${encodeURIComponent(activeChannelOwner)}`}
                  className={`snap-start shrink-0 w-[250px] sm:w-[270px] rounded-[20px] border bg-[var(--bg-card)] overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md ${
                    theme.isShort ? "border-orange-500/45" : "border-[#7C3AED]/45"
                  }`}
                >
                  <div
                    className={`h-1.5 w-full ${
                      theme.isShort ? "bg-[var(--format-short)]" : "bg-[var(--format-long)]"
                    }`}
                  />
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[var(--bg-elevated)] border border-[var(--border-card)] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[var(--text-primary)]">
                        #{v.rank}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${theme.badgeClass}`}
                      >
                        {theme.shortLabel}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${getScoreBadgeClasses(
                          v.seoScore
                        )}`}
                      >
                        {v.seoScore}/100
                      </span>
                    </div>

                    {v.thumbnail ? (
                      <StudioImage
                        src={v.thumbnail}
                        alt=""
                        className="h-28 w-full rounded-xl object-cover bg-slate-200"
                      />
                    ) : (
                      <div
                        className={`h-28 w-full rounded-xl flex items-center justify-center ${
                          theme.isShort
                            ? "bg-orange-500/10 text-orange-600"
                            : "bg-[#7C3AED]/10 text-[#7C3AED]"
                        }`}
                      >
                        {theme.isShort ? <Smartphone className="h-7 w-7" /> : <Film className="h-7 w-7" />}
                      </div>
                    )}

                    <div className="font-heading text-xs font-bold text-[var(--text-primary)] line-clamp-2 min-h-[32px]">
                      {v.title}
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" /> {v.views.toLocaleString()}
                      </span>
                      <span>{v.publishedLabel}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. FILTERABLE UPLOADED VIDEOS GRID */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "ALL", label: `All (${stats.total})` },
            { key: "Short", label: `Short Video (${stats.shortsCount})` },
            { key: "Long-form", label: `Long Video (${stats.longsCount})` },
            { key: "NEEDS_SEO", label: `Needs SEO (${stats.needsSeo})` },
          ].map((item) => {
            const active = filter === item.key;
            const activeCls =
              item.key === "Short"
                ? FORMAT_COLOR_THEMES.Short.activePillClass
                : item.key === "Long-form"
                ? FORMAT_COLOR_THEMES["Long-form"].activePillClass
                : item.key === "NEEDS_SEO"
                ? "border-[#DC2626] bg-[#DC2626] text-white"
                : "border-[#2563EB] bg-[#2563EB] text-white";
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key as typeof filter)}
                className={`min-h-[36px] rounded-full border px-3.5 text-xs font-bold transition ${
                  active
                    ? activeCls
                    : "border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {ytConnected && (
          <div className="flex gap-1.5 sm:max-w-xs w-full">
            <input
              className={inputClass + " min-h-[36px] py-1.5 text-xs"}
              placeholder="Paste YouTube URL / Video ID..."
              value={videoLookup}
              onChange={(e) => setVideoLookup(e.target.value)}
            />
            <button
              type="button"
              onClick={() => fetchChannelVideos(videoLookup)}
              className={secondaryBtnClass + " min-h-[36px] px-3 text-xs shrink-0"}
              aria-label="Search video"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {filteredVideos.length === 0 ? (
        <EmptyState
          icon={<Video className="h-6 w-6" />}
          title="No videos to analyze yet"
          description={
            ytConnected
              ? "Upload a video to your connected YouTube channel or switch filters."
              : "Create a story in New Story (or connect your YouTube channel above) to inspect its full SEO score and AI suggestions."
          }
          action={
            <Link href="/stories" className={primaryBtnClass}>
              Go to New Story
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((v) => {
            const theme = getFormatTheme(v.format);
            const barColor =
              v.seoScore >= 80
                ? "bg-[#16A34A]"
                : v.seoScore >= 60
                ? "bg-orange-500"
                : "bg-[#DC2626]";
            return (
              <Link
                key={v.routeId}
                href={`/youtube-analysis/${encodeURIComponent(v.routeId)}?owner=${encodeURIComponent(activeChannelOwner)}`}
                className={`group rounded-[20px] border bg-[var(--bg-card)] overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg flex flex-col ${
                  theme.isShort
                    ? "border-orange-500/35 hover:border-orange-500"
                    : "border-[#7C3AED]/35 hover:border-[#7C3AED]"
                }`}
              >
                <div
                  className={`h-1.5 w-full ${
                    theme.isShort ? "bg-[var(--format-short)]" : "bg-[var(--format-long)]"
                  }`}
                />
                <div className="p-4 flex flex-col flex-1 gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass}`}
                    >
                      {theme.isShort ? (
                        <Smartphone className="h-3 w-3" />
                      ) : (
                        <Film className="h-3 w-3" />
                      )}
                      {theme.label}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[var(--text-muted)]">
                      Rank #{v.rank}
                    </span>
                  </div>

                  {v.thumbnail ? (
                    <StudioImage
                      src={v.thumbnail}
                      alt=""
                      className="h-36 w-full rounded-xl object-cover bg-slate-200"
                    />
                  ) : (
                    <div
                      className={`h-36 w-full rounded-xl flex items-center justify-center ${
                        theme.isShort
                          ? "bg-orange-500/10 text-orange-600"
                          : "bg-[#7C3AED]/10 text-[#7C3AED]"
                      }`}
                    >
                      {theme.isShort ? (
                        <Smartphone className="h-8 w-8" />
                      ) : (
                        <Film className="h-8 w-8" />
                      )}
                    </div>
                  )}

                  <div className="font-heading text-sm font-bold text-[var(--text-primary)] line-clamp-2 flex-1">
                    {v.title}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[var(--text-muted)]">SEO Score</span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {v.seoScore}/100 ({v.grade})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${v.seoScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border-card)] pt-2.5 text-xs">
                    <span className="font-mono text-[var(--text-muted)] inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5" /> {v.views.toLocaleString()} · {v.publishedLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#2563EB] group-hover:translate-x-0.5 transition">
                      Analyze <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
