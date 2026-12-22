"use client";

import React, { useEffect, useMemo, useState } from "react";
import {displayDate} from "@/lib/displayDate";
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
import { useStudio } from "@/context/StudioContext";
import { FORMAT_COLOR_THEMES } from "@/lib/formatColors";
import { newDraft, channelDefaults } from "@/lib/studioPreferences";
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
    isVisibleToViewer,
    createCompletedStoryToCalendar,
    supabaseConnected,
  } = useStudio();

  const [quickSaveError, setQuickSaveError] = useState<string | null>(null);
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [agendaDate,setAgendaDate]=useState("");
  const [quickFormat, setQuickFormat] = useState<VideoFormat>("Short");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickNotes, setQuickNotes] = useState("");
  const [quickOwner, setQuickOwner] = useState<"Shuvashish" | "Advit">("Shuvashish");

  const openDateModal = (dateStr: string) => {
    setAgendaDate(dateStr);
    setSelectedDateStr(dateStr);
    setQuickTitle("");
    setQuickNotes("");
    if (adminViewFilter === "Advit" || adminViewFilter === "Shuvashish") {
      setQuickOwner(adminViewFilter);
    }
    const target = isAdmin ? (adminViewFilter === "Advit" || adminViewFilter === "Shuvashish" ? adminViewFilter : quickOwner) : currentUser;
    setQuickFormat(channelDefaults(target).format);
  };

  const handleQuickCreate = (openFullEditor: boolean) => {
    if (!selectedDateStr || !quickTitle.trim()) return;
    const cleanTitle = quickTitle.trim();
    const targetOwner = isAdmin ? quickOwner : currentUser;
    const code = `BP-${String(state.stories.length + 1).padStart(3, "0")}`;
    const bp = newDraft(code, targetOwner, quickFormat);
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

  const unfinished = visibleStories.filter(s=>s.uploadDate && !isStoryCompleted(s.id)).sort((a,b)=>(a.uploadDate || "").localeCompare(b.uploadDate || ""));
  const overdue = unfinished.filter(s=>s.uploadDate! < todayYMD);
  const due = unfinished.filter(s=>s.uploadDate === todayYMD);
  const nextShort = unfinished.find(s=>s.format==="Short" && s.uploadDate! > todayYMD);
  const nextLong = unfinished.find(s=>s.format==="Long-form" && s.uploadDate! > todayYMD);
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


  const shiftMonth = (dir: -1 | 1) => {
    const next = shiftCalendarMonth(cursorDate, dir);
    setAgendaDate(""); setCursorDate(next);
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
        subtitle="Select a date to schedule a video or view its stories."
        actions={
          <div className="flex flex-wrap w-full gap-2">
            <Link href="/stories" className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              New Story
            </Link>
          <Link href="/import-story" className={secondaryBtnClass}>Import Story</Link>
            <Link href="/completed" className={secondaryBtnClass}>
              <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
              Completed Videos ({completedCount})
            </Link>
          </div>
        }
      />

      {quickSaveError && <div role="alert" className="rounded-xl border border-red-500/40 p-3 text-sm text-[var(--text-primary)]">{quickSaveError}</div>}
      {[{label:"Overdue",list:overdue},{label:"Due today",list:due}].map(({label,list})=>list.length>0 &&
        <details open key={label} className={`rounded-xl border px-4 ${label==="Overdue" ? "border-rose-500/30 bg-rose-500/5" : "border-blue-500/25 bg-blue-500/5"}`}>
          <summary className="cursor-pointer py-3 text-sm font-semibold">{label} ({list.length})</summary>
          {list.map(s=><Link key={s.id} className="flex items-center justify-between gap-3 border-t border-current/10 py-3 text-sm hover:underline" href={"/stories/"+encodeURIComponent(s.id)}><span className="truncate font-medium">{s.title}</span><span className="shrink-0 text-xs text-[var(--text-muted)]">{displayDate(s.uploadDate)}</span></Link>)}
        </details>
      )}
      {(nextShort || nextLong) && (
        <div className={nextLong && nextShort ? "grid gap-2.5 sm:grid-cols-2":"grid"}>
          {nextLong && <Link
            href={nextLong ? `/stories/${nextLong.id}` : "/stories"}
            className={`flex items-center justify-between gap-3 rounded-[20px] border px-4 py-3 transition ${FORMAT_COLOR_THEMES["Long-form"].softLinkClass}`}
          >
            <div className="min-w-0">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${FORMAT_COLOR_THEMES["Long-form"].accentTextClass}`}>
                Next long video
              </div>
              <div className="mt-0.5 truncate font-heading text-sm font-bold text-[var(--text-primary)]">
                {nextLong ? nextLong.title : "None scheduled — add in New Story"}
              </div>
            </div>
            {nextLong?.uploadDate && (
              <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold ${FORMAT_COLOR_THEMES["Long-form"].datePillClass}`}>
                {displayDate(nextLong.uploadDate)}
              </span>
            )}
          </Link>}
          {nextShort && <Link
            href={nextShort ? `/stories/${nextShort.id}` : "/stories"}
            className={`flex items-center justify-between gap-3 rounded-[20px] border px-4 py-3 transition ${FORMAT_COLOR_THEMES.Short.softLinkClass}`}
          >
            <div className="min-w-0">
              <div className={`text-[10px] font-bold uppercase tracking-wider ${FORMAT_COLOR_THEMES.Short.accentTextClass}`}>
                Next short video
              </div>
              <div className="mt-0.5 truncate font-heading text-sm font-bold text-[var(--text-primary)]">
                {nextShort ? nextShort.title : "None scheduled — add in New Story"}
              </div>
            </div>
            {nextShort?.uploadDate && (
              <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold ${FORMAT_COLOR_THEMES.Short.datePillClass}`}>
                {displayDate(nextShort.uploadDate)}
              </span>
            )}
          </Link>}
        </div>
      )}

      <Card className="space-y-4 p-2.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:gap-3">
            <button
              onClick={() => shiftMonth(-1)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              aria-label="Previous month"
            >
              <ChevronLeft className="size-5 shrink-0" />
            </button>
            <div aria-live="polite" aria-atomic="true" className="font-heading flex-1 min-w-0 text-center text-base sm:text-lg font-bold text-[var(--text-primary)]">
              {cursorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <button
              onClick={() => shiftMonth(1)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              aria-label="Next month"
            >
              <ChevronRight className="size-5 shrink-0" />
            </button>
            <button type="button" onClick={()=>{setAgendaDate(todayYMD);setCursorDate(new Date(todayDate));}} className={secondaryBtnClass+" calendar-today"}>Today</button>
          </div>
          <div role="group" aria-label="Filter videos" className="grid w-full grid-cols-3 gap-1 rounded-xl bg-[var(--bg-page)] p-1 sm:w-auto">
            {(["ALL","Short","Long-form"] as const).map((format,i)=>
              <button key={format} type="button" aria-pressed={formatFilter===format} onClick={()=>setFormatFilter(format)}
                className="min-h-11 rounded-lg px-1 text-[13px] font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] aria-pressed:bg-[var(--bg-card)] aria-pressed:text-blue-700 aria-pressed:shadow-sm sm:px-4 dark:aria-pressed:text-blue-300">
                {["All videos","Shorts","Long-form"][i]}
              </button>)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-[var(--border-card)] px-1 py-3 text-xs text-[var(--text-muted)]">
          <strong className="text-[var(--text-primary)]">This week</strong>
          {([{label:"Shorts",count:thisWeekStats.shorts,goal:3,color:"bg-orange-600"},{label:"Long",count:thisWeekStats.longs,goal:1,color:"bg-violet-600"}]).map(({label,count,goal,color})=>{
            const targets = !(isAdmin && (adminViewFilter==="ALL" || adminViewFilter==="Yuvraj"));
            return <span key={label} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`size-2 rounded-full ${color}`}/>{label}
              <strong className="text-[var(--text-primary)]">{count}{targets && "/"+goal}</strong>
              {targets && <span aria-hidden="true" className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[var(--border-card)] sm:block"><span className={`block h-full ${color}`} style={{width:Math.min(100,count/goal*100)+"%"}}/></span>}
            </span>;
          })}
        </div>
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
                  ? "border-emerald-700 bg-emerald-700 text-white"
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

                className={`relative min-w-0 min-h-[60px] sm:min-h-[92px] rounded-xl sm:rounded-2xl border p-1 sm:p-2 transition overflow-hidden hover:ring-2 hover:ring-[#2563EB]/40 ${cellBgClass} ${
                  isToday && isFilledDark ? "ring-2 ring-[#2563EB]" : ""
                }`}
              >
                <button type="button" onClick={() => openDateModal(cell.dateStr)} aria-current={isToday ? "date" : undefined} aria-label={`Schedule story on ${cell.dateStr}`} className="after:absolute after:inset-0 cursor-pointer flex min-h-8 w-full items-center justify-between gap-0.5 text-left">
                  <div className="flex items-center gap-1">
                    <span
                      className={`text-[13px] sm:text-sm font-semibold ${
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
                        className={`hidden xl:inline rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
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
                      className={`hidden 2xl:inline text-[10px] font-bold uppercase tracking-wider ${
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
                        className={`relative z-10 flex min-h-9 sm:min-h-11 w-full items-center text-left rounded-lg sm:rounded-xl px-1 sm:px-2.5 py-0.5 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition ${pillClass}`}
                      >
                        <div className="flex items-center gap-1 truncate">
                      {st.format === "Long-form" ? (
                        <Film aria-hidden="true" className="size-4 shrink-0" />
                      ) : (
                        <Smartphone aria-hidden="true" className="size-4 shrink-0" />
                      )}
                          <span className={`sr-only sm:not-sr-only sm:truncate ${done ? "line-through" : ""}`} title={`${st.title} — ${done ? "Completed" : isPast ? "Overdue" : "Scheduled"}`}>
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--border-card)] pt-2.5 text-[11px] font-medium text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Today
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${FORMAT_COLOR_THEMES["Long-form"].dotClass}`} /> Long-form
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${FORMAT_COLOR_THEMES.Short.dotClass}`} /> Short
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" /> Past completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-600" /> Completed
          </span>
        </div>
      </Card>

      {agendaDate && calendarStories.some(s=>s.uploadDate===agendaDate) && <Card className="p-4">
        <h2 className="font-heading font-bold">{displayDate(agendaDate)}</h2>
        {calendarStories.filter(s=>s.uploadDate===agendaDate).map(s=>
          <Link key={s.id} className="mt-2 flex min-h-11 items-center justify-between gap-3 border-t border-[var(--border-card)] py-2 text-sm" href={"/stories/"+encodeURIComponent(s.id)}>
            <span className="min-w-0 break-words font-semibold">{s.title}</span>
            <span className="shrink-0 text-xs text-[var(--text-muted)]">{s.format} · {isStoryCompleted(s.id)?"Done":s.uploadDate!<todayYMD?"Overdue":"Scheduled"}</span>
          </Link>)}
      </Card>}
      {/* Date Click Modal: View Existing & Quick-Create Extra Short / Long Story */}
      <Modal
        open={Boolean(selectedDateStr)}
        onClose={() => setSelectedDateStr(null)}
        title={selectedDateStr ? `Schedule on ${displayDate(selectedDateStr)}` : "Schedule Story"}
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
                Add video · {displayDate(selectedDateStr)}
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

              {isAdmin && (adminViewFilter === "ALL" || adminViewFilter === "Yuvraj") && (
                <div>
                  <label className={labelClass}>Assign Story To</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["Shuvashish", "Advit"] as const).map((member) => (
                      <button
                        key={member}
                        type="button"
                        onClick={() => {setQuickOwner(member);setQuickFormat(channelDefaults(member).format);}}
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
                  required aria-required="true" aria-describedby="quick-title-hint"
                  autoFocus
                  className={inputClass + " font-heading font-semibold"}
                  placeholder="Enter video title..."
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                />
                <p id="quick-title-hint" className="mt-1 text-xs text-[var(--text-muted)]">A title is required to schedule this story.</p>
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
