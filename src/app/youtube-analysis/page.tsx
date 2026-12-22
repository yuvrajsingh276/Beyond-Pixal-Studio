"use client";

import { StudioImage } from "@/components/StudioImage";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Video,
  RefreshCw,

  Eye,
  Film,
  Smartphone,

  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Search,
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
import {displayDate} from "@/lib/displayDate";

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
  const { state, hydrated, isAdmin, isStoryCompleted } = useStudio();
  const videoRequest = useRef<AbortController | null>(null);

  const [connection,setConnection]=useState<"checking"|"known"|"error">("checking");
  const [showQueue,setShowQueue]=useState(false);
  const [failed,setFailed]=useState(false);
  const [channelStatuses, setChannelStatuses] = useState<
    Record<"Shuvashish" | "Advit", { connected: boolean; channel: ChannelInfo | null }>
  >({
    Shuvashish: { connected: false, channel: null },
    Advit: { connected: false, channel: null },
  });
  const ytConnected = channelStatuses[activeChannelOwner].connected;
  const channel = channelStatuses[activeChannelOwner].channel;
  const live=ytConnected && !showQueue;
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

  const activeChannelName = channelLabels[activeChannelOwner];



  const fetchChannelVideos = useCallback(async (specific?: string) => {
    videoRequest.current?.abort();
    const controller = new AbortController();
    videoRequest.current = controller;
    const { signal } = controller;
    setLoadingVideos(true); setFailed(false); setFeedback(null); setYtVideos([]);
    try {
      const params = new URLSearchParams({ owner: activeChannelOwner });
      if (specific) params.set("video", specific);
      const res = await fetch("/api/youtube/videos?" + params, { cache: "no-store", signal });
      const data = await res.json();
      if (signal.aborted) return;
      if (!res.ok || !data.ok || !Array.isArray(data.videos)) {
        setFailed(true); setFeedback({ok:false,msg:specific?"No matching video on this channel. Check the link or refresh.":"Could not load videos. Try Refresh."});
        return;
      }
      setYtVideos(data.videos);
    } catch {
      if (!signal.aborted) { setFailed(true); setFeedback({ok:false,msg:"Unable to load videos. Try Refresh."}); }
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
      setConnection("known");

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
      if (!signal.aborted) setConnection("error");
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
            msg: "YouTube setup is incomplete. Contact the workspace admin.",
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

    if (live) {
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
          publishedLabel: v.publishedAt ? displayDate(v.publishedAt.slice(0,10)) : "Uploaded",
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
            : displayDate(st.uploadDate) || "Scheduled",
          views: 0,
          likes: 0,
          comments: 0,
          privacyStatus: isStoryCompleted(st.id) ? "completed" : "queue",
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
  }, [live, ytVideos, hydrated, state.stories, activeChannelOwner, isStoryCompleted]);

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



  return (
    <div className="space-y-5">
      <PageHeader
        title="YouTube Analysis"
        subtitle={activeChannelName}
        actions={
          ytConnected ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
              onClick={()=>{setVideoLookup("");setShowQueue(false);void fetchChannelVideos();}}
                disabled={loadingVideos}
                className={secondaryBtnClass + " min-h-[40px] px-4 text-xs"}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingVideos ? "animate-spin" : ""}`} />
                Refresh
              </button>
                <Link href="/settings#integrations" className={secondaryBtnClass}>Manage connection</Link>
            </div>
          ) : (
            <Link href="/settings#integrations" className={primaryBtnClass}>Manage connection</Link>
          )
        }
      />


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

      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold">{live ? channel?.title || activeChannelName : "Studio queue"}</h2>
          <Badge variant={ytConnected?"green":"amber"}>{connection==="checking"?"Checking connection…":connection==="error"?"Connection unavailable":ytConnected?"YouTube connected":"YouTube not connected"}</Badge>
        </div>
        {ytConnected && <div role="group" aria-label="Video source" className="studio-switch">
          {["YouTube uploads","Studio queue"].map((label,i)=><button key={label} aria-pressed={showQueue===!!i} onClick={()=>{setShowQueue(!!i);setFilter("ALL");}}>{label}</button>)}
        </div>}
        <p className="text-sm text-[var(--text-muted)]">{live?"SEO scores are estimates. Video formats are inferred from #Shorts.":"These are Studio stories. Uploads and views are not verified."}</p>
        {live && channel && <p className="text-sm font-semibold">{Number(channel.subscribers).toLocaleString()} subscribers · {Number(channel.views).toLocaleString()} channel views</p>}
        {stats.total>0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[[live?"Uploads shown":"Stories",stats.total],["Average SEO",stats.avgScore+"/100"],["Needs SEO",stats.needsSeo],["Shorts / Long",stats.shortsCount+" / "+stats.longsCount]].map(([label,value])=>
            <div key={label} className="rounded-xl bg-[var(--bg-elevated)] p-3"><p className="text-xs text-[var(--text-muted)]">{label}</p><strong className="text-lg">{value}</strong></div>)}
        </div>}
        {stats.total>0 && <details>
          <summary className="cursor-pointer py-3 text-sm font-semibold">Format averages</summary>
          {[[stats.shortsCount,"Shorts",stats.avgShortScore,stats.avgShortViews],[stats.longsCount,"Long-form",stats.avgLongScore,stats.avgLongViews]].map(([count,label,seo,views])=>Number(count)>0 && <p key={label} className="py-1 text-sm">{label} · SEO {seo}/100{live && " · "+Number(views).toLocaleString()+" avg views"}</p>)}
        </details>}
      </Card>
      {/* 3. FILTERABLE UPLOADED VIDEOS GRID */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-2 xl:flex xl:flex-wrap">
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
                type="button" aria-pressed={active}
                onClick={() => setFilter(item.key as typeof filter)}
                className={`min-h-11 rounded-xl border px-3.5 text-xs font-bold transition ${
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

        {live && (
          <div className="flex gap-1.5 sm:max-w-xs w-full">
            <input
              className={inputClass + " min-h-[36px] py-1.5 text-xs"}
              aria-label="Video URL or ID" placeholder="Video URL or ID"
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

      {live && loadingVideos ? <p role="status">Loading uploads…</p> : live && failed ? <p role="alert">Uploads unavailable. Refresh to try again.</p> : filteredVideos.length === 0 ? (
        <EmptyState
          icon={<Video className="h-6 w-6" />}
          title={stats.total?"No matches":live?"No uploads found":"No stories yet"}
          description={stats.total?"Try another filter.":live?"Check the connected channel or open Studio queue.":"Create a story to review its SEO."}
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
                  {live?"Views":"SEO"} rank #{v.rank}
                    </span>
                  </div>

                  {v.thumbnail ? (
                    <StudioImage
                      src={v.thumbnail}
                      alt=""
                      className="h-20 sm:h-36 w-full rounded-xl object-cover bg-slate-200"
                    />
                  ) : (
                    <div
                      className={`h-16 sm:h-36 w-full rounded-xl flex items-center justify-center ${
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
                    {live && <><Eye className="h-3.5 w-3.5" /> {v.views.toLocaleString()} · </>}{v.publishedLabel}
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
