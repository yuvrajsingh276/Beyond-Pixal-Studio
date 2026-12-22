"use client";

import React, { useEffect, useMemo, useState } from "react";
import {StoryCover,useStoryCovers} from "@/components/StoryCover";
import {displayDate} from "@/lib/displayDate";
import Link from "next/link";
import {
  FileText,
  Eye,
  Clapperboard,
  Users,
  ArrowRight,
  Film,
  Smartphone,
  Plus,
} from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import { getFormatTheme } from "@/lib/formatColors";
import { deadlineItems, localDateKey } from "@/lib/productionInsights";
import { STORY_PRODUCTION_STEPS, getProductionPercent } from "@/lib/productionSteps";
import { Story } from "@/types/studio";
import {
  Card,
  EmptyState,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";


function getGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function calculateStoryProgress(st: Story, completed: boolean): {
  pct: number;
  stage: string;
} {
  if (completed) return { pct: 100, stage: "Published" };
  if (typeof st.productionStep === "number" && st.productionStep >= 1) {
    const clamped = Math.min(6, Math.max(1, st.productionStep));
    const stepDef = STORY_PRODUCTION_STEPS[clamped - 1];
    return {
      pct: getProductionPercent(clamped, false),
      stage: stepDef?.label ?? "Story Ready",
    };
  }
  let score = 0;
  if (st.title?.trim()) score += 15;
  if (st.logline?.trim()) score += 15;
  if (st.fullScript?.trim() && st.fullScript.trim().length > 40) score += 25;
  if (st.scenes && st.scenes.length > 0) score += 20;
  if (st.uploadDate) score += 15;
  if (st.approvalStatus === "Approved") score += 10;

  const pct = Math.min(95, Math.max(10, score));
  const stage =
    pct >= 75
      ? "Final Review"
      : pct >= 50
      ? "In Production"
      : pct >= 30
      ? "Scripting & Visuals"
      : "Idea & Planning";
  return { pct, stage };
}

export default function OverviewPage() {
  const {
    state,
    hydrated,
    isAdmin,
    currentUser,
    isVisibleToViewer,
    isStoryCompleted,
  } = useStudio();

  const cover=useStoryCovers();
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);
  const [ytChannels, setYtChannels] = useState<
    Array<{
      owner: string;
      connected?: boolean;
      channel?: { views?: string; subscribers?: string } | null;
    }>
  >([]);

  useEffect(() => {
    fetch("/api/youtube/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.channels) return;
        const list = Array.isArray(data.channels)
          ? data.channels
          : Object.entries(data.channels).map(([owner, val]) => ({
              owner,
              ...(val as object),
            }));
        setYtChannels(list);
      })
      .catch(() => {});
  }, []);

  const ytStats = useMemo(() => {
    let views = 0;
    let subs = 0;
    let anyConnected = false;
    for (const ch of ytChannels) {
      if (!isVisibleToViewer(ch.owner)) continue;
      if (ch?.connected && ch.channel) {
        anyConnected = true;
        views += Number(ch.channel.views || 0);
        subs += Number(ch.channel.subscribers || 0);
      }
    }
    return { connected: anyConnected, views, subscribers: subs };
  }, [ytChannels, isVisibleToViewer]);

  const visibleStories = useMemo(
    () => state.stories.filter((s) => isVisibleToViewer(s.createdBy)),
    [state.stories, isVisibleToViewer]
  );

  const inProductionStories = useMemo(
    () => visibleStories.filter((s) => !isStoryCompleted(s.id)),
    [visibleStories, isStoryCompleted]
  );

  const completedStories = useMemo(
    () => visibleStories.filter((s) => isStoryCompleted(s.id)),
    [visibleStories, isStoryCompleted]
  );

  const pipelineItems = useMemo(
    () =>
    [...inProductionStories].sort((a,b)=>(a.uploadDate || "9999").localeCompare(b.uploadDate || "9999")).slice(0,3).map((st) => {
        const done = isStoryCompleted(st.id);
        const { pct, stage } = calculateStoryProgress(st, done);
        return { story: st, done, pct, stage };
      }),
    [inProductionStories, isStoryCompleted]
  );

  const alerts = deadlineItems(visibleStories, new Set(completedStories.map((story) => story.id)), localDateKey(nowDate));
  const overdueCount = alerts.filter((item) => item.daysLeft < 0).length;
  const reviewCount = visibleStories.filter((story) => story.videoReview?.status === "In Review" || story.videoReview?.status === "Needs Revision").length;

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-16 w-72 rounded-2xl bg-[var(--bg-card)]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="h-28 rounded-[20px] bg-[var(--bg-card)]" />
          <div className="h-28 rounded-[20px] bg-[var(--bg-card)]" />
          <div className="h-28 rounded-[20px] bg-[var(--bg-card)]" />
          <div className="h-28 rounded-[20px] bg-[var(--bg-card)]" />
        </div>
        <div className="h-64 rounded-[20px] bg-[var(--bg-card)]" />
      </div>
    );
  }

  const formattedDate = nowDate.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const greeting = getGreeting(nowDate.getHours());

  return (
    <div className="space-y-5">
      {/* Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {formattedDate}
          </div>
          <h1 className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {greeting}, {currentUser}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Here&apos;s what&apos;s happening across your channel today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/stories" className={primaryBtnClass}>
            <Plus className="h-4 w-4" />
            New Story
          </Link>
          <Link href="/import-story" className={secondaryBtnClass}>Import Story</Link>
          <Link href="/" className={secondaryBtnClass}>
            Open Calendar
          </Link>
        </div>
      </div>

      {((state.settings.deadlineAlerts && alerts.length > 0) || (state.settings.reviewAlerts && reviewCount > 0)) && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0 flex-auto space-y-1">
            <h2 className="font-heading text-base font-bold">Needs attention</h2>
            {state.settings.deadlineAlerts && alerts.length > 0 && <p className="text-sm text-[var(--text-muted)]">{overdueCount} overdue · {alerts.length - overdueCount} due in the next 7 days</p>}
            {state.settings.deadlineAlerts && alerts.slice(0,3).map(item=><Link className="flex min-h-11 items-center justify-between gap-3 border-t border-[var(--border-card)] text-sm" key={item.id} href={"/stories/"+encodeURIComponent(item.storyId)}><span className="truncate font-semibold">{item.title}</span><span className={item.daysLeft<0?"shrink-0 text-rose-700 dark:text-rose-300":"shrink-0"}>{displayDate(item.date)}</span></Link>)}
            {state.settings.reviewAlerts && reviewCount > 0 && <p className="text-sm text-[var(--text-muted)]">{reviewCount} video reviews need attention</p>}
          </div>
          <Link href="/reports#deadlines" className={secondaryBtnClass}>View alerts</Link>
        </Card>
      )}

      {/* 4 KPI Cards: Panel Content | Published Views | In Production | Subscribers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Total stories
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2563EB]/12 text-[#2563EB]">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {visibleStories.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {completedStories.length} completed
          </div>
        </Card>

        {ytStats.connected && <Card className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Published Views
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#16A34A]/12 text-[#16A34A]">
              <Eye className="h-4 w-4" />
            </div>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {ytStats.connected ? ytStats.views.toLocaleString() : "—"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {ytStats.connected ? "Live from YouTube" : "Connect YouTube in Analysis"}
          </div>
        </Card>}

        <Card className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              In Production
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-500/12 text-orange-600">
              <Clapperboard className="h-4 w-4" />
            </div>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {inProductionStories.length}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Upcoming &amp; active videos
          </div>
        </Card>

        {ytStats.connected ? <Card className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Subscribers
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7C3AED]/12 text-[#7C3AED]">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[var(--text-primary)]">
            {ytStats.connected ? ytStats.subscribers.toLocaleString() : "—"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {ytStats.connected ? "Total channel subscribers" : "Connect YouTube in Analysis"}
          </div>
        </Card> : <Card className="col-span-2 flex flex-wrap items-center justify-between gap-3 p-4">
          <div><h2 className="font-semibold">YouTube metrics</h2><p className="text-sm text-[var(--text-muted)]">Connect a channel to see views and subscribers.</p></div>
          <Link className={secondaryBtnClass} href="/settings#integrations">Connect YouTube</Link>
        </Card>}
      </div>

      {/* Large Production Pipeline Card */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-3.5">
          <div>
            <h2 className="font-heading text-lg font-extrabold text-[var(--text-primary)]">
            Next in production
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
            Up to three active videos by planned date.
            </p>
          </div>
          <Link href="/production" className={secondaryBtnClass}>View all ({inProductionStories.length})</Link>
        </div>

        {pipelineItems.length === 0 ? (
          <EmptyState
            icon={<Clapperboard className="h-6 w-6" />}
            title="No active videos"
            description="Create a story in New Story or click any date on the Dashboard Calendar to start tracking progress."
            action={
              <Link href="/stories" className={primaryBtnClass}>
                <Plus className="h-4 w-4" />
                Create First Story
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {pipelineItems.map(({ story, done, pct, stage }) => {
              const theme = getFormatTheme(story.format);
              const barCls = done
                ? "bg-[#16A34A]"
                : theme.isShort
                ? "bg-[var(--format-short)]"
                : "bg-[var(--format-long)]";

              return (
                <Link
                  key={story.id}
                  href={`/stories/${story.id}`}
                  className="block rounded-2xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-4 transition hover:border-[#2563EB]/50"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex flex-wrap items-center gap-2">
                      <StoryCover small src={cover(story)}/>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${theme.badgeClass}`}
                      >
                        {theme.isShort ? (
                          <Smartphone className="h-3 w-3" />
                        ) : (
                          <Film className="h-3 w-3" />
                        )}
                        {theme.shortLabel}
                      </span>
                      <span className="font-heading text-sm font-bold text-[var(--text-primary)] line-clamp-2 break-words">
                        {story.title}
                      </span>
                      {story.uploadDate && <span className="text-xs font-medium">{displayDate(story.uploadDate)}</span>}
                      {isAdmin && story.createdBy && (
                        <span className="text-[11px] text-[var(--text-muted)]">
                          · {story.createdBy}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        {stage}
                      </span>
                      <span className="font-mono text-sm font-extrabold tabular-nums text-[var(--text-primary)] min-w-[42px] text-right">
                        {pct}%
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#2563EB]" />
                    </div>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)] border border-[var(--border-card)]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barCls}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
