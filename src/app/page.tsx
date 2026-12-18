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
import { useStudio } from "@/context/StudioContext";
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
  const { state, hydrated, isStoryCompleted } = useStudio();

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

  // Filter stories by format (both upcoming and completed appear on calendar, with distinct colors)
  const calendarStories = useMemo(() => {
    return state.stories.filter((s) => {
      if (formatFilter !== "ALL" && s.format !== formatFilter) return false;
      return true;
    });
  }, [state.stories, formatFilter]);

  const completedCount = useMemo(
    () => state.stories.filter((s) => isStoryCompleted(s.id)).length,
    [state.stories, isStoryCompleted]
  );

  const nextShort = useMemo(() => {
    return state.stories
      .filter((s) => !isStoryCompleted(s.id) && s.format === "Short" && s.uploadDate)
      .sort((a, b) => (a.uploadDate || "").localeCompare(b.uploadDate || ""))[0] ?? null;
  }, [state.stories, isStoryCompleted]);

  const nextLong = useMemo(() => {
    return state.stories
      .filter((s) => !isStoryCompleted(s.id) && s.format === "Long-form" && s.uploadDate)
      .sort((a, b) => (a.uploadDate || "").localeCompare(b.uploadDate || ""))[0] ?? null;
  }, [state.stories, isStoryCompleted]);

  // Current week quota (Sun-Sat containing today) for upcoming videos
  const thisWeekStats = useMemo(() => {
    const start = new Date(todayDate);
    start.setDate(todayDate.getDate() - todayDate.getDay());
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    const active = state.stories.filter((s) => !isStoryCompleted(s.id) && s.uploadDate);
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

      {/* Next Up Focus Strip (1-glance summary before the Calendar) */}
      {(nextShort || nextLong) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href={nextLong ? `/stories/${nextLong.id}` : "/stories"}
            className="flex items-center justify-between gap-3 rounded-[20px] border border-[#7C3AED]/35 bg-[#7C3AED]/10 px-4 py-3 transition hover:border-[#7C3AED]"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED] dark:text-violet-300">
                Next Upcoming Long Video
              </div>
              <div className="mt-0.5 truncate font-heading text-sm font-bold text-[var(--text-primary)]">
                {nextLong ? nextLong.title : "None scheduled — add in New Story"}
              </div>
            </div>
            {nextLong?.uploadDate && (
              <span className="shrink-0 rounded-full bg-[#7C3AED] px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                {nextLong.uploadDate}
              </span>
            )}
          </Link>

          <Link
            href={nextShort ? `/stories/${nextShort.id}` : "/stories"}
            className="flex items-center justify-between gap-3 rounded-[20px] border border-orange-500/35 bg-orange-500/10 px-4 py-3 transition hover:border-orange-500"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-300">
                Next Upcoming Short Video
              </div>
              <div className="mt-0.5 truncate font-heading text-sm font-bold text-[var(--text-primary)]">
                {nextShort ? nextShort.title : "None scheduled — add in New Story"}
              </div>
            </div>
            {nextShort?.uploadDate && (
              <span className="shrink-0 rounded-full bg-orange-500 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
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
            <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" /> Upcoming Long Video (Purple)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Upcoming Short Video (Orange)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Past Completed (Red)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-600" /> Completed (Grey)
          </span>
        </div>
      </Card>

      {/* Complete Monthly Calendar Grid */}
      <Card className="p-4 sm:p-5">
        <div className="hidden md:grid md:grid-cols-7 gap-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              className="pb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              {d}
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
              ? "border-[#7C3AED] bg-[#7C3AED] text-white shadow-md shadow-[#7C3AED]/20"
              : upcomingShort
              ? "border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/20"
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
                className={`min-h-[115px] rounded-2xl border p-2.5 transition ${cellBgClass} ${
                  isToday && isFilledDark ? "ring-2 ring-[#2563EB]" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono text-xs font-bold ${
                        isToday
                          ? "rounded-full bg-[#2563EB] px-2 py-0.5 text-white"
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
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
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
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isFilledDark ? "text-white" : "text-[#2563EB] dark:text-[#93C5FD]"
                      }`}
                    >
                      Today
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-1.5">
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
                        className={`block w-full text-left rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${pillClass}`}
                      >
                        <div className="flex items-center gap-1 truncate">
                          {st.format === "Long-form" ? (
                            <Film className="h-3 w-3 shrink-0" />
                          ) : (
                            <Smartphone className="h-3 w-3 shrink-0" />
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

        {/* Mobile Agenda View */}
        <div className="space-y-3 md:hidden">
          <div className="flex items-center justify-between rounded-xl border border-[#2563EB] bg-[#2563EB]/15 px-3.5 py-2.5 text-xs">
            <span className="font-bold text-[#2563EB] dark:text-[#93C5FD]">
              Today: {todayYMD}
            </span>
            <span className="font-mono text-[var(--text-muted)]">
              {calendarStories.length} videos
            </span>
          </div>

          {calendarStories.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              No videos scheduled. Go to New Story to add one!
            </p>
          ) : (
            calendarStories
              .slice()
              .sort((a, b) => (a.uploadDate || "").localeCompare(b.uploadDate || ""))
              .map((st) => {
                const done = isStoryCompleted(st.id);
                const isPast = Boolean(st.uploadDate && st.uploadDate < todayYMD);
                const cardColor = done
                  ? isPast
                    ? "border-[#DC2626] bg-[#DC2626] text-white"
                    : "border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  : st.format === "Long-form"
                  ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                  : "border-orange-500 bg-orange-500 text-white";

                return (
                  <Link
                    key={st.id}
                    href={`/stories/${st.id}`}
                    className={`block w-full text-left rounded-2xl border p-4 space-y-1.5 transition ${cardColor}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                        {done
                          ? "Completed"
                          : st.format === "Long-form"
                          ? "Long"
                          : "Short"}
                      </span>
                      <span className="font-mono text-xs font-semibold">
                        {st.uploadDate || "Unscheduled"}
                      </span>
                    </div>
                    <div className={`font-heading text-sm font-bold ${done ? "line-through" : ""}`}>
                      {st.title}
                    </div>
                  </Link>
                );
              })
          )}
        </div>
      </Card>
    </div>
  );
}
