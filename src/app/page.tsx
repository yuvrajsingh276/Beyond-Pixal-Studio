"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Film,
  Smartphone,
  CalendarPlus,
  ExternalLink,
} from "lucide-react";
import { AdminViewFilter, useStudio } from "@/context/StudioContext";
import { FORMAT_COLOR_THEMES } from "@/lib/formatColors";
import { createEmptyBlueprint } from "@/data/blueprintSample";
import { readBlueprints, writeBlueprints } from "@/lib/blueprintStorage";
import { shiftCalendarMonth } from "@/lib/scheduling";
import { VideoFormat } from "@/types/studio";
import {
  Card,
  Modal,
  PageHeader,
  inputClass,
  labelClass,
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
  const router = useRouter();
  const {
    state,
    hydrated,
    isStoryCompleted,
    isAdmin,
    currentUser,
    adminViewFilter,
    setAdminViewFilter,
    isVisibleToViewer,
    createCompletedStoryToCalendar,
    supabaseConnected,
  } = useStudio();

  const [quickSaveError, setQuickSaveError] = useState<string | null>(null);
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [quickFormat, setQuickFormat] = useState<VideoFormat>("Short");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickNotes, setQuickNotes] = useState("");
  const [quickOwner, setQuickOwner] = useState<"Shuvashish" | "Advit">("Shuvashish");

  const openDateModal = (dateStr: string) => {
    setSelectedDateStr(dateStr);
    setQuickTitle("");
    setQuickNotes("");
    if (adminViewFilter === "Advit" || adminViewFilter === "Shuvashish") {
      setQuickOwner(adminViewFilter);
    }
    // Suggest Short on Mon/Wed/Fri, Long otherwise (user can freely toggle either!)
    const [y, m, d] = dateStr.split("-").map(Number);
    const dow = y && m && d ? new Date(y, m - 1, d).getDay() : 1;
    setQuickFormat(dow === 1 || dow === 3 || dow === 5 ? "Short" : "Long-form");
  };

  const handleQuickCreate = (openFullEditor: boolean) => {
    if (!selectedDateStr || !quickTitle.trim()) return;
    const cleanTitle = quickTitle.trim();
    const targetOwner = isAdmin ? quickOwner : currentUser;
    const code = `BP-${String(state.stories.length + 1).padStart(3, "0")}`;
    const bp = createEmptyBlueprint(code, quickFormat, targetOwner);
    bp.title = cleanTitle;
    bp.fullConcept = quickNotes.trim();
    bp.shortDescription = quickNotes.trim();
    bp.targetDuration = quickFormat === "Short" ? "45–60 seconds" : "6–7 minutes";
    bp.overallStatus = "Ready";
    const { storyId, code: linkedCode } = createCompletedStoryToCalendar({
      title: cleanTitle, format: quickFormat, notes: quickNotes.trim(),
      scheduledDate: selectedDateStr, createdBy: targetOwner, blueprintId: bp.id, code,
    });
    bp.storyId = storyId;
    bp.code = linkedCode;
    try {
      writeBlueprints([bp, ...readBlueprints()]);
      if (supabaseConnected) {
        void fetch("/api/studio/sync", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blueprints: [bp] }),
        }).then(async (res) => {
          const result = await res.json();
          if (!res.ok || !result.ok || !result.configured) throw new Error("Cloud save failed");
        }).catch(() => setQuickSaveError("Story scheduled, but its blueprint cloud save failed. Open New Story on this device to retry."));
      }
    } catch {
      setQuickSaveError("Story scheduled, but its blueprint could not be saved locally. Please check browser storage.");
    }

    setSelectedDateStr(null);
    if (openFullEditor) {
      router.push(`/stories/${encodeURIComponent(storyId)}`);
    }
  };

  const [todayDate, setTodayDate] = useState<Date>(() => new Date());
  const todayYMD = useMemo(() => formatYMD(todayDate), [todayDate]);

  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [agendaDate, setAgendaDate] = useState("");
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

  // Current week quota (Sun-Sat containing today), including completed slots
  const thisWeekStats = useMemo(() => {
    const start = new Date(todayDate);
    start.setDate(todayDate.getDate() - todayDate.getDay());
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    const active = visibleStories.filter((s) => s.uploadDate);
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
  }, [visibleStories, todayDate]);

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

  const agendaDays = monthCells.filter((cell) => cell.inMonth && (cell.dateStr === todayYMD || calendarStories.some((story) => story.uploadDate === cell.dateStr)));

  const shiftMonth = (dir: -1 | 1) => {
    const next = shiftCalendarMonth(cursorDate, dir);
    setCursorDate(next);
    setAgendaDate("");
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
    <div className="space-y-3.5">
      <PageHeader
        title="Production Calendar"
        subtitle="Plan upcoming videos, open story details or schedule a new production."
        actions={
          <>
            <Link href="/stories" className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              New Story
            </Link>
            <Link href="/completed" className={secondaryBtnClass}>
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              Completed Videos ({completedCount})
            </Link>
          </>
        }
      />

      {quickSaveError && <div role="alert" className="rounded-xl border border-red-500/40 p-3 text-sm text-[var(--text-primary)]">{quickSaveError}</div>}
      {/* Next Up Focus Strip (1-glance summary before the Calendar) */}
      {(nextShort || nextLong) && (
        <div className="grid gap-2.5 sm:grid-cols-2">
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

      {/* Unified Command Bar: Filter + Admin View + Weekly Quota + Month Nav */}
      <Card className="p-3.5 space-y-2.5">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <PillNav
              activeKey={formatFilter}
              onSelect={(k) => setFormatFilter(k as typeof formatFilter)}
              items={[
                { key: "ALL", label: "All Videos" },
                { key: "Short", label: "Short Video" },
                { key: "Long-form", label: "Long Video" },
              ]}
            />
            {isAdmin && (
              <PillNav
                activeKey={adminViewFilter === "Yuvraj" ? "ALL" : adminViewFilter}
                onSelect={(k) => setAdminViewFilter(k as AdminViewFilter)}
                items={[
                  { key: "ALL", label: "All Channels" },
                  { key: "Shuvashish", label: "Shuvashish" },
                  { key: "Advit", label: "Advit" },
                ]}
              />
            )}

            <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-xs text-[var(--text-muted)]">
              This Week: <strong className="text-[var(--text-primary)]">{thisWeekStats.shorts}{isAdmin && (adminViewFilter === "ALL" || adminViewFilter === "Yuvraj") ? "" : "/3"}</strong> Shorts ·{" "}
              <strong className="text-[var(--text-primary)]">{thisWeekStats.longs}{isAdmin && (adminViewFilter === "ALL" || adminViewFilter === "Yuvraj") ? "" : "/1"}</strong> Long
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => { setCursorDate(new Date(todayDate)); setAgendaDate(""); }} className={secondaryBtnClass}>Today</button>
            <button
              onClick={() => shiftMonth(-1)}
              className={secondaryBtnClass + " min-w-11 px-3"}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="font-heading flex-1 min-w-[100px] text-center text-sm font-bold text-[var(--text-primary)]">
              {cursorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <button
              onClick={() => shiftMonth(1)}
              className={secondaryBtnClass + " min-w-11 px-3"}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-card)] pt-2.5 text-[11px] font-medium text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Today
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${FORMAT_COLOR_THEMES["Long-form"].dotClass}`} /> Long-form
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${FORMAT_COLOR_THEMES.Short.dotClass}`} /> Short
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Past completed
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-600" /> Completed
          </span>
        </div>
      </Card>

      {/* Mobile agenda keeps full story titles and touch-friendly actions visible. */}
      <Card className="space-y-3 p-4 lg:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold">Monthly agenda</h2>
          <span className="text-sm text-[var(--text-muted)]">{agendaDays.length} active days</span>
        </div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (agendaDate) openDateModal(agendaDate); }}>
          <div className="min-w-0 flex-1">
            <label htmlFor="agenda-date" className={labelClass}>Choose a date</label>
            <input id="agenda-date" type="date" className={inputClass} value={agendaDate} onChange={(event) => setAgendaDate(event.target.value)} />
          </div>
          <button type="submit" disabled={!agendaDate} className={primaryBtnClass}><Plus className="h-4 w-4" /> Schedule</button>
        </form>
        {agendaDays.length === 0 && <p className="rounded-xl bg-[var(--bg-elevated)] p-4 text-sm text-[var(--text-muted)]">No videos scheduled for this month. Choose a date above to add one.</p>}
        {agendaDays.map((cell) => {
          const [year, month, day] = cell.dateStr.split("-").map(Number);
          const dayStories = calendarStories.filter((story) => story.uploadDate === cell.dateStr);
          return (
            <section key={cell.dateStr} className="rounded-xl border border-[var(--border-card)] p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  {new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                  {cell.dateStr === todayYMD && <span className="ml-2 text-blue-700 dark:text-blue-300">Today</span>}
                </h3>
                <button type="button" onClick={() => openDateModal(cell.dateStr)} aria-label={`Schedule story on ${cell.dateStr}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] text-blue-700 dark:text-blue-300"><Plus className="h-5 w-5" /></button>
              </div>
              {dayStories.length === 0 && <p className="text-sm text-[var(--text-muted)]">Nothing scheduled.</p>}
              <div className="space-y-2">
                {dayStories.map((story) => {
                  const done = isStoryCompleted(story.id);
                  const theme = FORMAT_COLOR_THEMES[story.format];
                  return (
                    <Link key={story.id} href={`/stories/${story.id}`} className={`flex min-h-11 items-center gap-3 rounded-xl border p-3 ${theme.softLinkClass}`}>
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${theme.dotClass}`} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold">{story.title}</p>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">{theme.label} · {done ? "Completed" : cell.dateStr < todayYMD ? "Overdue" : "Scheduled"}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </Card>

      {/* Desktop monthly calendar */}
      <Card className="hidden p-5 lg:block">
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

                className={`min-h-[60px] sm:min-h-[92px] rounded-xl sm:rounded-2xl border p-1 sm:p-2 transition overflow-hidden hover:ring-2 hover:ring-[#2563EB]/40 ${cellBgClass} ${
                  isToday && isFilledDark ? "ring-2 ring-[#2563EB]" : ""
                }`}
              >
                <button type="button" onClick={() => openDateModal(cell.dateStr)} aria-label={`Schedule story on ${cell.dateStr}`} className="flex min-h-8 w-full items-center justify-between gap-0.5 text-left">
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
                </button>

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
                        className={`block w-full text-left rounded-lg sm:rounded-xl px-1 sm:px-2.5 py-0.5 sm:py-1.5 text-xs font-semibold transition ${pillClass}`}
                      >
                        <div className="flex items-center gap-1 truncate">
                          {st.format === "Long-form" ? (
                            <Film className="hidden sm:inline h-3 w-3 shrink-0" />
                          ) : (
                            <Smartphone className="hidden sm:inline h-3 w-3 shrink-0" />
                          )}
                          <span className={`truncate ${done ? "line-through" : ""}`} title={`${st.title} — ${done ? "Completed" : isPast ? "Overdue" : "Scheduled"}`}>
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

      {/* Date Click Modal: View Existing & Quick-Create Extra Short / Long Story */}
      <Modal
        open={Boolean(selectedDateStr)}
        onClose={() => setSelectedDateStr(null)}
        title={selectedDateStr ? `Schedule on ${selectedDateStr}` : "Schedule Story"}
        maxWidth="max-w-lg"
      >
        {selectedDateStr && (
          <div className="space-y-4">
            {/* Existing stories on this date */}
            {calendarStories.filter((s) => s.uploadDate === selectedDateStr).length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Already Scheduled on This Date
                </div>
                {calendarStories
                  .filter((s) => s.uploadDate === selectedDateStr)
                  .map((st) => {
                    const th = FORMAT_COLOR_THEMES[st.format === "Short" ? "Short" : "Long-form"];
                    return (
                      <Link
                        key={st.id}
                        href={`/stories/${st.id}`}
                        onClick={() => setSelectedDateStr(null)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-semibold hover:border-[#2563EB]/50"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${th.dotClass}`} />
                          <span className="truncate text-[var(--text-primary)]">{st.title}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[#2563EB] shrink-0">
                          Open <ExternalLink className="h-3 w-3" />
                        </span>
                      </Link>
                    );
                  })}
              </div>
            )}

            {/* Quick Add Extra Short / Long Story */}
            <div className="space-y-3 border-t border-[var(--border-card)] pt-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Add New / Extra Video on {selectedDateStr}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQuickFormat("Short")}
                  aria-pressed={quickFormat === "Short"}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition ${
                    quickFormat === "Short"
                      ? FORMAT_COLOR_THEMES.Short.activePillClass
                      : `border-[var(--border-card)] bg-[var(--bg-elevated)] ${FORMAT_COLOR_THEMES.Short.inactiveHoverClass}`
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  Short Video
                </button>
                <button
                  type="button"
                  onClick={() => setQuickFormat("Long-form")}
                  aria-pressed={quickFormat === "Long-form"}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition ${
                    quickFormat === "Long-form"
                      ? FORMAT_COLOR_THEMES["Long-form"].activePillClass
                      : `border-[var(--border-card)] bg-[var(--bg-elevated)] ${FORMAT_COLOR_THEMES["Long-form"].inactiveHoverClass}`
                  }`}
                >
                  <Film className="h-4 w-4" />
                  Long Video
                </button>
              </div>

              {isAdmin && (
                <div>
                  <label className={labelClass}>Assign Story To</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["Shuvashish", "Advit"] as const).map((member) => (
                      <button
                        key={member}
                        type="button"
                        onClick={() => setQuickOwner(member)}
                        aria-pressed={quickOwner === member}
                        className={`inline-flex min-h-11 items-center justify-center rounded-full border text-xs font-bold transition ${
                          quickOwner === member
                            ? "border-[#2563EB] bg-[#2563EB] text-white shadow-sm"
                            : "border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {member}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="quick-story-title" className={labelClass}>Story Title</label>
                <input
                  id="quick-story-title"
                  autoFocus
                  className={inputClass + " font-heading font-semibold"}
                  placeholder="Enter video title..."
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="quick-story-notes" className={labelClass}>Concept / Notes (Optional)</label>
                <textarea
                  id="quick-story-notes"
                  rows={2}
                  className={inputClass + " min-h-[72px] text-xs"}
                  placeholder="Short idea or production notes..."
                  value={quickNotes}
                  onChange={(e) => setQuickNotes(e.target.value)}
                />
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={!quickTitle.trim()}
                  onClick={() => handleQuickCreate(false)}
                  className={secondaryBtnClass + " justify-center disabled:opacity-50"}
                >
                  <CalendarPlus className="h-4 w-4" />
                  Schedule on Date
                </button>
                <button
                  type="button"
                  disabled={!quickTitle.trim()}
                  onClick={() => handleQuickCreate(true)}
                  className={primaryBtnClass + " justify-center disabled:opacity-50"}
                >
                  <Plus className="h-4 w-4" />
                  Create &amp; Open Details
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
