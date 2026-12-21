"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, RotateCcw, ArrowLeft, Search, ArrowRight, Trash2 } from "lucide-react";
import { AdminViewFilter, useStudio } from "@/context/StudioContext";
import { getFormatTheme } from "@/lib/formatColors";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  SampleBadge,
  inputClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { CountUp, PillNav, SpotlightCard } from "@/components/reactbits";

export default function CompletedPage() {
  const {
    state,
    hydrated,
    isStoryCompleted,
    setEpisodeCompleted,
    deleteStory,
    canEdit,
    isAdmin,
    currentUser,
    adminViewFilter,
    setAdminViewFilter,
    isVisibleToViewer,
  } = useStudio();
  const [filter, setFilter] = useState<"ALL" | "Short" | "Long-form">("ALL");
  const [search, setSearch] = useState("");

  const allCompleted = useMemo(() => {
    if (!hydrated) return [];
    return state.stories.filter(
      (s) => isVisibleToViewer(s.createdBy) && isStoryCompleted(s.id)
    );
  }, [hydrated, state.stories, isStoryCompleted, isVisibleToViewer]);

  const completedStories = useMemo(() => {
    const q = search.toLowerCase();
    return allCompleted.filter((s) => {
      if (filter !== "ALL" && s.format !== filter) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.code.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allCompleted, filter, search]);

  const completedLong = allCompleted.filter((s) => s.format === "Long-form").length;
  const completedShort = allCompleted.filter((s) => s.format === "Short").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Completed Videos"
        subtitle="Archive of finished and uploaded videos. Open any video to review its full script and scenes."
        actions={
          <Link href="/" className={secondaryBtnClass}>
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard Calendar
          </Link>
        }
      />

      {/* Admin View Switcher */}
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-[#2563EB]/25 bg-[#2563EB]/6 px-4 py-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#93C5FD]">
            Admin View
          </span>
          <PillNav
            activeKey={adminViewFilter === "Yuvraj" ? "ALL" : adminViewFilter}
            onSelect={(k) => setAdminViewFilter(k as AdminViewFilter)}
            items={[
              { key: "ALL", label: "All Channels" },
              { key: "Shuvashish", label: "Shuvashish" },
              { key: "Advit", label: "Advit" },
            ]}
          />
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <SpotlightCard className="p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Total Completed</div>
          <div className="mt-1 font-heading text-2xl font-bold text-[#16A34A] dark:text-emerald-400">
            <CountUp to={allCompleted.length} />
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Long Videos</div>
          <div className="mt-1 font-heading text-2xl font-bold text-[#7C3AED] dark:text-violet-300">
            <CountUp to={completedLong} />
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Short Videos</div>
          <div className="mt-1 font-heading text-2xl font-bold text-orange-500">
            <CountUp to={completedShort} />
          </div>
        </SpotlightCard>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PillNav
          activeKey={filter}
          onSelect={(k) => setFilter(k as typeof filter)}
          items={[
            { key: "ALL", label: `All (${allCompleted.length})` },
            { key: "Short", label: `Shorts (${completedShort})` },
            { key: "Long-form", label: `Long (${completedLong})` },
          ]}
        />

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--text-muted)]" />
          <input
            className={inputClass + " pl-9"}
            placeholder="Search completed videos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {completedStories.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="No completed videos match"
          description="Click any upcoming project on the Dashboard Calendar and press 'Complete Video' to move it here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {completedStories.map((st) => (
            <Card key={st.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB] dark:text-[#93C5FD]">
                      {st.code}
                    </span>
                    <Badge variant="green">Completed</Badge>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getFormatTheme(st.format).badgeClass}`}
                    >
                      {getFormatTheme(st.format).label}
                    </span>
                    {st.isSample && <SampleBadge />}
                  </div>
                </div>
                <h3 className="font-heading text-base font-bold text-[var(--text-primary)]">
                  {st.title}
                </h3>
                <p className="text-xs text-[var(--text-muted)] line-clamp-3">
                  {st.fullScript || st.logline || "Completed video."}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-card)] pt-3">
                <Link
                  href={`/stories/${st.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                >
                  Open Full Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setEpisodeCompleted(st.id, false)}
                      className={secondaryBtnClass + " min-h-[36px] px-3 text-xs"}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Move back to Calendar
                    </button>
                    {(isAdmin || !st.createdBy || st.createdBy === currentUser) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${st.title}" permanently?`)) {
                            deleteStory(st.id);
                          }
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#DC2626]/35 bg-[#DC2626]/8 px-3 text-xs font-semibold text-[#DC2626] transition hover:bg-[#DC2626]/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
