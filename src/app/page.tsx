"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Film,
  Smartphone,
} from "lucide-react";
import { AdminViewFilter, useStudio } from "@/context/StudioContext";
import { FORMAT_COLOR_THEMES } from "@/lib/formatColors";
import {
  Card,
  PageHeader,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { PillNav } from "@/components/reactbits";

function formatYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function DashboardPage() {
  const {
    state,
    hydrated,
    isStoryCompleted,
    isAdmin,
    adminViewFilter,
    setAdminViewFilter,
    isVisibleToViewer,
  } = useStudio();

  const [todayDate, setTodayDate] = useState<Date>(() => new Date(2026, 11, 18));
  const todayYMD = useMemo(() => formatYMD(todayDate), [todayDate]);

  const [cursorDate, setCursorDate] = useState<Date>(() => new Date(2026, 11, 18));
  const [formatFilter, setFormatFilter] = useState<"ALL" | "Short" | "Long-form">("ALL");

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const now = new Date();
      setTodayDate(now);
      setCursorDate(now);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter stories by owner visibility and format
  const visibleStories = useMemo(() => {
    return state.stories.filter((s) => isVisibleToViewer(s.createdBy));
  }, [state.stories, isVisibleToViewer]);

  const calendarStories = useMemo(() => {
    return visibleStories.filter((s) => {
      if (formatFilter !== "ALL" && s.format !== formatFilter) return false;
      return true;
    });
  }, [visibleStories, formatFilter]);

  const completedCount = useMemo(
    () => visibleStories.filter((s) => isStoryCompleted(s.id)).length,
    [visibleStories, isStoryCompleted]
  );

  const nextShort = useMemo(() => {
    return visibleStories
      .filter((s) => !isStoryCompleted(s.id) && s.format === "Short" && s.uploadDate)
      .sort((a, b) => (a.uploadDate || "").localeCompare(b.uploadDate || ""))[0] ?? null;
  }, [visibleStories, isStoryCompleted]);

  const nextLong = useMemo(() => {
    return visibleStories
      .filter((s) => !isStoryCompleted(s.id) && s.format === "Long-form" && s.uploadDate)
      .sort((a, b) => (a.uploadDate || "").localeCompare(b.uploadDate || ""))[0] ?? null;
  }, [visibleStories, isStoryCompleted]);

  // Current week quota (Sun-Sat containing today) for upcoming videos
  const thisWeekStats = useMemo(() => {
    const start = new Date(todayDate);
    start.setDate(todayDate.getDate() - todayDate.getDay());
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    const active = visibleStories.filter((s) => !isStoryCompleted(s.id) && s.uploadDate);
    let shorts = 0;
    let longs = 0;
    for (const s of active) {
      const [y, m, d] = (s.uploadDate || "").split("-").map(Number);
      if (!y || !m || !d) continue;
      const dt = new Date(y, m - 1, d);
      if (dt >= start && dt <= end) {
        if (s.format === "Short") shorts++;
        else longs++;
      }
    }
    return { shorts, longs };
  }, [state.stories, isStoryCompleted, todayDate]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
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
  }, [cursorDate]);

  const shiftMonth = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    next.setMonth(next.getMonth() + dir);
    setCursorDate(next);
  };

  if (!hydrated) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-[var(--bg-card)]" />
        <div className="h-96 rounded-[20px] bg-[var(--bg-card)]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Production Calendar"
        subtitle="Click any video on the calendar to open its complete detail page."
        actions={
          <>
            <Link href="/stories" className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              New Story
            </Link>
            <Link href="/completed" className={secondaryBtnClass}>
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              Complete Video ({completedCount})
            </Link>
          </>
        }
      />

      {/* Admin Only: Switch View Between All Team, Yuvraj, Shuvashish, and Advit */}
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-[#2563EB]/25 bg-[#2563EB]/6 px-4 py-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#93C5FD]">
            Admin View
          </span>
          <PillNav
            activeKey={adminViewFilter}
            onSelect={(k) => setAdminViewFilter(k as AdminViewFilter)}
            items={[
              { key: "ALL", label: "All Team" },
              { key: "Yuvraj", label: "Yuvraj" },
              { key: "Shuvashish", label: "Shuvashish" },
              { key: "Advit", label: "Advit" },
            ]}
          />
        </div>
      )}

      {/* Next Up Focus Strip (1-glance summary before the Calendar) */}
      {(nextShort || nextLong) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href={nextLong ? `/stories/${nextLong.id}` : "/stories"}
            className={`flex items-center justify-between gap-3 rounded-[20px] border px-4 py-3 transition ${FORMAT_COLOR_THEMES["Long-form"].softLinkClass}`}
          >
            <div className="min-w-0">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${FORMAT_COLOR_THEMES["Long-form"].accentTextClass}`}>
                Next Upcoming Long Video
              </div>
              <div className="mt-0.5 truncate font-heading text-sm font-bold text-[var(--text-primary)]">
                {nextLong ? nextLong.title : "None scheduled — add in New Story"}
              </div>
            </div>
            {nextLong?.uploadDate && (
              <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold ${FORMAT_COLOR_THEMES["Long-form"].datePillClass}`}>
                {nextLong.uploadDate}
              </span>
            )}
          </Link>

          <Link
            href={nextShort ? `/stories/${nextShort.id}` : "/stories"}
            className={`flex items-center justify-between gap-3 rounded-[20px] border px-4 py-3 transition ${FORMAT_COLOR_THEMES.Short.softLinkClass}`}
          >
            <div className="min-w-0">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${FORMAT_COLOR_THEMES.Short.accentTextClass}`}>
                Next Upcoming Short Video
              </div>
              <div className="mt-0.5 truncate font-heading text-sm font-bold text-[var(--text-primary)]">
                {nextShort ? nextShort.title : "None scheduled — add in New Story"}
              </div>
            </div>
            {nextShort?.uploadDate && (
              <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold ${FORMAT_COLOR_THEMES.Short.datePillClass}`}>
                {nextShort.uploadDate}
              </span>
            )}
          </Link>
        </div>
      )}

      {/* Top Controls: Filter + Weekly Quota + Month Nav */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <PillNav
              activeKey={formatFilter}
              onSelect={(k) => setFormatFilter(k as typeof formatFilter)}
              items={[
                { key: "ALL", label: "All Videos" },
                { key: "Short", label: "Short Video" },
                { key: "Long-form", label: "Long Video" },
              ]}
            />

            <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-xs text-[var(--text-muted)]">
              This Week: <strong className="text-[var(--text-primary)]">{thisWeekStats.shorts}/3</strong> Shorts ·{" "}
              <strong className="text-[var(--text-primary)]">{thisWeekStats.longs}/1</strong> Long
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => shiftMonth(-1)}
              className={secondaryBtnClass + " min-h-[38px] px-3"}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="font-heading min-w-[145px] text-center text-sm font-bold text-[var(--text-primary)]">
              {cursorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <button
              onClick={() => shiftMonth(1)}
              className={secondaryBtnClass + " min-h-[38px] px-3"}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-card)] pt-2.5 text-[11px] font-medium text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Today (Blue)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${FORMAT_COLOR_THEMES["Long-form"].dotClass}`} /> Upcoming Long Video (Purple)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${FORMAT_COLOR_THEMES.Short.dotClass}`} /> Upcoming Short Video (Orange)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Past Completed (Red)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-600" /> Completed (Grey)
          </span>
        </div>
      </Card>

      {/* Complete Monthly Calendar Grid (Same on Mobile & Desktop) */}
      <Card className="p-2.5 sm:p-5">
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              className="pb-1.5 text-center text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              <span className="sm:hidden">{d.slice(0, 2)}</span>
              <span className="hidden sm:inline">{d}</span>
            </div>
          ))}

          {monthCells.map((cell) => {
            const isToday = cell.dateStr === todayYMD;
            const isPast = cell.dateStr < todayYMD;
            const dayStories = calendarStories.filter((s) => s.uploadDate === cell.dateStr);
            const hasLong = dayStories.some((s) => s.format === "Long-form");
            const hasShort = dayStories.some((s) => s.format === "Short");
            const upcomingLong = dayStories.some(
              (s) => !isStoryCompleted(s.id) && s.format === "Long-form"
            );
            const upcomingShort = dayStories.some(
              (s) => !isStoryCompleted(s.id) && s.format === "Short"
            );
            const onlyCompleted =
              dayStories.length > 0 && dayStories.every((s) => isStoryCompleted(s.id));
            const pastCompleted = isPast && onlyCompleted;

            const cellBgClass = upcomingLong
              ? FORMAT_COLOR_THEMES["Long-form"].solidCellClass
              : upcomingShort
              ? FORMAT_COLOR_THEMES.Short.solidCellClass
              : pastCompleted
              ? "border-[#DC2626] bg-[#DC2626] text-white shadow-md shadow-[#DC2626]/20"
              : onlyCompleted
              ? "border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              : isToday
              ? "border-[#2563EB] bg-[#2563EB]/15 ring-2 ring-[#2563EB]/40"
              : cell.inMonth
              ? "border-[var(--border-card)] bg-[var(--bg-card)]"
              : "border-[var(--border-card)]/40 bg-[var(--bg-page)]/60 opacity-45";

            const isFilledDark = upcomingLong || upcomingShort || pastCompleted;
            const dateTypeLabel =
              hasLong && hasShort
                ? "Long · Short"
                : hasLong
                ? "Long"
                : hasShort
                ? "Short"
                : null;

            return (
              <div
                key={cell.dateStr}
                className={`min-h-[64px] sm:min-h-[115px] rounded-xl sm:rounded-2xl border p-1 sm:p-2.5 transition overflow-hidden ${cellBgClass} ${
                  isToday && isFilledDark ? "ring-2 ring-[#2563EB]" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-0.5">
                  <div className="flex items-center gap-1">
                    <span
                      className={`font-mono text-[10px] sm:text-xs font-bold ${
                        isToday
                          ? "rounded-full bg-[#2563EB] px-1.5 sm:px-2 py-0.5 text-white"
                          : isFilledDark
                          ? "text-white"
                          : onlyCompleted
                          ? "text-slate-700 dark:text-slate-300"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dateTypeLabel && (
                      <span
                        className={`hidden sm:inline rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          isFilledDark
                            ? "bg-white/20 text-white"
                            : "bg-slate-300/70 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {dateTypeLabel}
                      </span>
                    )}
                  </div>
                  {isToday && (
                    <span
                      className={`hidden sm:inline text-[10px] font-bold uppercase tracking-wider ${
                        isFilledDark ? "text-white" : "text-[#2563EB] dark:text-[#93C5FD]"
                      }`}
                    >
                      Today
                    </span>
                  )}
                </div>

                <div className="mt-1 sm:mt-2 space-y-1">
                  {dayStories.map((st) => {
                    const done = isStoryCompleted(st.id);
                    const pillClass = done
                      ? isFilledDark
                        ? "bg-black/25 text-white/80"
                        : "bg-slate-300/70 text-slate-600 dark:bg-slate-700/80 dark:text-slate-300"
                      : "bg-white/20 text-white hover:bg-white/30 backdrop-blur-xs";

                    return (
                      <Link
                        key={st.id}
                        href={`/stories/${st.id}`}
                        className={`block w-full text-left rounded-lg sm:rounded-xl px-1 sm:px-2.5 py-0.5 sm:py-1.5 text-[9px] sm:text-[11px] font-semibold transition ${pillClass}`}
                      >
                        <div className="flex items-center gap-1 truncate">
                          {st.format === "Long-form" ? (
                            <Film className="hidden sm:inline h-3 w-3 shrink-0" />
                          ) : (
                            <Smartphone className="hidden sm:inline h-3 w-3 shrink-0" />
                          )}
                          <span className={`truncate ${done ? "line-through" : ""}`}>
                            {st.title}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
