"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  GripVertical,
} from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  Modal,
  PageHeader,
  SampleBadge,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { CalendarEvent, ContentPillar, VideoFormat } from "@/types/studio";

const PILLARS: ContentPillar[] = [
  "What If?",
  "Science & Psychology",
  "Mysteries & Future",
  "Fictional 3D Stories",
];

function formatYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function CalendarPage() {
  const { state, updateState, setEpisodeCompleted, canEdit } = useStudio();
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [cursorDate, setCursorDate] = useState(() => new Date(2026, 11, 18)); // Dec 2026
  const [pillarFilter, setPillarFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [dragEventId, setDragEventId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [form, setForm] = useState<Omit<CalendarEvent, "id">>({
    title: "",
    date: "2026-12-22",
    type: "Production Milestone",
    format: "Long-form",
    pillar: "What If?",
    status: "Planned",
  });

  const filteredEvents = useMemo(() => {
    return state.calendar.filter((ev) => {
      if (pillarFilter !== "ALL" && ev.pillar !== pillarFilter) return false;
      if (statusFilter !== "ALL" && ev.status !== statusFilter) return false;
      return true;
    });
  }, [state.calendar, pillarFilter, statusFilter]);

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay(); // 0=Sun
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

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        dateStr: formatYMD(d),
        label: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      };
    });
  }, [cursorDate]);

  const handleDropOnDate = (targetDate: string) => {
    if (!dragEventId || !canEdit) return;
    const ev = state.calendar.find((c) => c.id === dragEventId);
    if (!ev || ev.date === targetDate) return;
    updateState(
      (prev) => ({
        ...prev,
        calendar: prev.calendar.map((c) => (c.id === dragEventId ? { ...c, date: targetDate } : c)),
      }),
      { action: `Rescheduled "${ev.title}" to ${targetDate}`, module: "Content Calendar", target: ev.title }
    );
    setDragEventId(null);
  };

  const openNewModal = (defaultDate?: string) => {
    setEditingEvent(null);
    setForm({
      title: "",
      date: defaultDate ?? formatYMD(cursorDate),
      type: "Production Milestone",
      format: "Long-form",
      pillar: "What If?",
      status: "Planned",
    });
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setForm({
      title: ev.title,
      date: ev.date,
      type: ev.type,
      format: ev.format,
      pillar: ev.pillar,
      status: ev.status,
      isSample: ev.isSample,
    });
    setModalOpen(true);
  };

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !canEdit) return;
    if (editingEvent) {
      updateState(
        (prev) => ({
          ...prev,
          calendar: prev.calendar.map((c) =>
            c.id === editingEvent.id ? { ...c, ...form, isSample: false } : c
          ),
        }),
        { action: `Updated calendar item "${form.title}"`, module: "Content Calendar", target: form.title }
      );
      if (editingEvent.relatedId && state.stories.some((s) => s.id === editingEvent.relatedId)) {
        setEpisodeCompleted(editingEvent.relatedId, form.status === "Done");
      }
    } else {
      const created: CalendarEvent = { id: uid("cal"), ...form };
      updateState(
        (prev) => ({ ...prev, calendar: [...prev.calendar, created] }),
        { action: `Scheduled "${form.title}" on ${form.date}`, module: "Content Calendar", target: form.title }
      );
    }
    setModalOpen(false);
  };

  const deleteEvent = (id: string) => {
    if (!canEdit) return;
    updateState(
      (prev) => ({ ...prev, calendar: prev.calendar.filter((c) => c.id !== id) }),
      { action: "Deleted calendar event", module: "Content Calendar", target: id }
    );
    setModalOpen(false);
  };

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === "month") next.setMonth(next.getMonth() + dir);
    else next.setDate(next.getDate() + dir * 7);
    setCursorDate(next);
  };

  const typeBadgeVariant = (type: CalendarEvent["type"]) => {
    if (type === "Publishing Date") return "green";
    if (type === "Story Deadline") return "amber";
    return "blue";
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Content Calendar"
        subtitle="Plan Long-form & Shorts, story deadlines, milestones, and publishing dates. Drag events to reschedule."
        actions={
          canEdit && (
            <button onClick={() => openNewModal()} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              Add Schedule Item
            </button>
          )
        }
      />

      {/* Controls Bar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => shiftPeriod(-1)} className={secondaryBtnClass + " px-3"}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="font-heading min-w-[150px] text-center text-base font-semibold text-[var(--text-primary)]">
              {cursorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            <button onClick={() => shiftPeriod(1)} className={secondaryBtnClass + " px-3"}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#A7B8D9]/20 bg-[#080B18] p-1">
              <button
                onClick={() => setViewMode("month")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  viewMode === "month" ? "bg-[#2769E8] text-white" : "text-[#A7B8D9]"
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setViewMode("week")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  viewMode === "week" ? "bg-[#2769E8] text-white" : "text-[#A7B8D9]"
                }`}
              >
                Weekly
              </button>
            </div>

            <select
              className={inputClass + " w-auto min-h-[38px] py-1.5 text-xs"}
              value={pillarFilter}
              onChange={(e) => setPillarFilter(e.target.value)}
            >
              <option value="ALL">All Pillars</option>
              {PILLARS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              className={inputClass + " w-auto min-h-[38px] py-1.5 text-xs"}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="Planned">Planned</option>
              <option value="In Progress">In Progress</option>
              <option value="Done">Done</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Monthly Grid (Desktop) / Agenda Cards (Mobile-friendly) */}
      {viewMode === "month" ? (
        <>
          <div className="hidden md:grid md:grid-cols-7 gap-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                className="px-2 py-1 text-center text-xs font-semibold uppercase tracking-wider text-[#A7B8D9]"
              >
                {d}
              </div>
            ))}
            {monthDays.map((cell) => {
              const dayEvents = filteredEvents.filter((e) => e.date === cell.dateStr);
              return (
                <div
                  key={cell.dateStr}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDate(cell.dateStr)}
                  onDoubleClick={() => canEdit && openNewModal(cell.dateStr)}
                  className={`min-h-[118px] rounded-xl border p-2 transition ${
                    cell.inMonth
                      ? "border-[#A7B8D9]/15 bg-[#10172A]"
                      : "border-[#A7B8D9]/5 bg-[#080B18]/50 opacity-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#A7B8D9]">{cell.dayNum}</span>
                    {canEdit && (
                      <button
                        onClick={() => openNewModal(cell.dateStr)}
                        className="rounded p-0.5 text-[#A7B8D9]/50 hover:bg-[#162038] hover:text-white"
                        title="Add item on this date"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        draggable={canEdit}
                        onDragStart={() => setDragEventId(ev.id)}
                        onClick={() => openEditModal(ev)}
                        className="cursor-pointer rounded-lg border border-[#2769E8]/35 bg-[#162038] px-2 py-1 text-[11px] hover:border-[#2769E8]"
                      >
                        <div className="flex items-center gap-1 font-medium text-white truncate">
                          <GripVertical className="h-3 w-3 shrink-0 text-[#A7B8D9]/60" />
                          <span className="truncate">{ev.title}</span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#A7B8D9] truncate">
                          {ev.format} · {ev.type}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Agenda List */}
          <div className="space-y-2.5 md:hidden">
            {filteredEvents
              .slice()
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((ev) => (
                <Card key={ev.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={typeBadgeVariant(ev.type)}>{ev.type}</Badge>
                        {ev.isSample && <SampleBadge />}
                      </div>
                      <h3 className="mt-2 font-heading text-sm font-semibold text-white">
                        {ev.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#A7B8D9]">
                        {ev.date} · {ev.format} · {ev.pillar}
                      </p>
                    </div>
                    <button
                      onClick={() => openEditModal(ev)}
                      className={secondaryBtnClass + " px-3 text-xs"}
                    >
                      Edit
                    </button>
                  </div>
                </Card>
              ))}
          </div>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((wd) => {
            const dayEvents = filteredEvents.filter((e) => e.date === wd.dateStr);
            return (
              <Card
                key={wd.dateStr}
                className="p-3 min-h-[160px]"
              >
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDate(wd.dateStr)}
                  className="h-full flex flex-col"
                >
                  <div className="flex items-center justify-between border-b border-[#A7B8D9]/12 pb-2 mb-2">
                    <span className="text-xs font-semibold text-white">{wd.label}</span>
                    {canEdit && (
                      <button
                        onClick={() => openNewModal(wd.dateStr)}
                        className="rounded p-1 text-[#A7B8D9] hover:bg-[#162038]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-2 flex-1">
                    {dayEvents.length === 0 ? (
                      <p className="text-[11px] text-[#A7B8D9]/50">No items</p>
                    ) : (
                      dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          draggable={canEdit}
                          onDragStart={() => setDragEventId(ev.id)}
                          onClick={() => openEditModal(ev)}
                          className="cursor-pointer rounded-xl border border-[#2769E8]/35 bg-[#080B18] p-2.5 text-xs"
                        >
                          <div className="font-semibold text-white">{ev.title}</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <Badge variant={typeBadgeVariant(ev.type)}>{ev.type}</Badge>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? "Edit Schedule Item" : "New Schedule Item"}
      >
        <form onSubmit={saveEvent} className="space-y-4">
          <div>
            <label className={labelClass}>Title</label>
            <input
              required
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. BP-002 Script Lock"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Date</label>
              <input
                type="date"
                required
                className={inputClass}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Milestone Type</label>
              <select
                className={inputClass}
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as CalendarEvent["type"] })
                }
              >
                <option value="Story Deadline">Story Deadline</option>
                <option value="Production Milestone">Production Milestone</option>
                <option value="Publishing Date">Publishing Date</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Format</label>
              <select
                className={inputClass}
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value as VideoFormat })}
              >
                <option value="Long-form">Long-form</option>
                <option value="Short">Short</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Content Pillar</label>
              <select
                className={inputClass}
                value={form.pillar}
                onChange={(e) => setForm({ ...form, pillar: e.target.value as ContentPillar })}
              >
                {PILLARS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select
                className={inputClass}
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as CalendarEvent["status"] })
                }
              >
                <option value="Planned">Planned</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editingEvent && canEdit ? (
              <button
                type="button"
                onClick={() => deleteEvent(editingEvent.id)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-sm font-medium text-rose-300"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
                Cancel
              </button>
              {canEdit && (
                <button type="submit" className={primaryBtnClass}>
                  Save Item
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
