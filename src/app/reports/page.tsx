"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, BarChart3, ClipboardList, History, Users } from "lucide-react";
import {displayDate} from "@/lib/displayDate";
import { useStudio } from "@/context/StudioContext";
import { Card, Badge, PageHeader, inputClass, labelClass, secondaryBtnClass } from "@/components/ui/StudioUI";
import { deadlineItems, localDateKey, productionMetrics, storiesInPeriod, visibleActivity, type ReportPeriod } from "@/lib/productionInsights";
import { STORY_PRODUCTION_STEPS } from "@/lib/productionSteps";

function Metric({ value, label }: { value: number | string; label: string }) {
  return <Card className="p-4"><p className="text-2xl font-bold tabular-nums">{value}</p><p className="mt-1 text-sm text-[var(--text-muted)]">{label}</p></Card>;
}
function SectionTitle({ title, icon }: { title: string; icon: React.ReactNode }) {
  return <h2 className="flex items-center gap-2 font-heading text-base font-bold">{icon}{title}</h2>;
}
function deadlineLabel(days: number) {
  return days < 0 ? `${-days}d overdue` : days === 0 ? "Due today" : `Due in ${days}d`;
}

export default function ReportsPage() {
  const { state, hydrated, isStoryCompleted, isVisibleToViewer, currentUser, isAdmin, adminViewFilter } = useStudio();
  const [activityLimit,setActivityLimit]=useState(6);
  const [tab,setTab]=useState("Analytics");
  const [today, setToday] = useState(() => localDateKey(new Date()));
  const [period, setPeriod] = useState<ReportPeriod>("all");
  const [deadlineFilter, setDeadlineFilter] = useState<"all" | "overdue" | "upcoming">("all");
  const [historyQuery, setHistoryQuery] = useState("");
  useEffect(() => {
    const id = window.setInterval(() => setToday(localDateKey(new Date())), 60000);
    return () => window.clearInterval(id);
  }, []);
  const stories = state.stories.filter((story) => isVisibleToViewer(story.createdBy));
  const completed = new Set(stories.filter((story) => isStoryCompleted(story.id)).map((story) => story.id));
  const cohort = storiesInPeriod(stories, today, period);
  const metrics = productionMetrics(cohort, completed);
  const deadlines = deadlineItems(stories, completed, today);
  const overdue = deadlines.filter((item) => item.daysLeft < 0);
  const upcoming = deadlines.filter((item) => item.daysLeft >= 0);
  const filtered = deadlineFilter === "overdue" ? overdue : deadlineFilter === "upcoming" ? upcoming : deadlines;
  const pendingReviews = stories.filter((story) => story.videoReview?.status === "In Review" || story.videoReview?.status === "Needs Revision");
  const activity = visibleActivity(state.activity, stories, currentUser, isAdmin, adminViewFilter === "ALL" || adminViewFilter === "Yuvraj")
    .filter((entry) => [entry.action, entry.module, entry.actor, entry.target].some((v) => (v || "").toLowerCase().includes(historyQuery.trim().toLowerCase())));
  if (!hydrated) return <p role="status" className="p-4 text-sm">Loading production reports…</p>;

  return <div className="space-y-4">
    <PageHeader title="Production Reports" subtitle="Review progress and deadlines." actions={<Link href="/production" className={secondaryBtnClass}>Production workspace</Link>} />
    <div role="group" aria-label="Report view" className="studio-switch">
      {["Analytics","Team","Activity"].map(name=><button key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</button>)}
    </div>
    {tab!=="Activity" && <>
    <Card className="flex flex-wrap items-end justify-between gap-3 p-4">
      <h2 className="font-heading font-semibold">Scheduled stories</h2>
      <label className={labelClass}>Report period<select className={inputClass} value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)}><option value="all">All stories</option><option value="week">This week (Sun–Sat)</option><option value="month">This month</option></select></label>
    </Card></>}
    {tab==="Analytics" && <>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric value={metrics.total} label="Scheduled stories" /><Metric value={metrics.completed} label="Marked completed" /><Metric value={metrics.active} label="In production" /><Metric value={`${metrics.completionRate}%`} label="Completion rate" /></div>
    <div className="grid gap-3 lg:grid-cols-2">
      <Card className="space-y-4 p-4">
        <SectionTitle icon={<BarChart3 className="h-5 w-5 text-blue-600 dark:text-blue-300" />} title="Production pipeline" />
        {STORY_PRODUCTION_STEPS.map((stage, index) => metrics.stages[index] > 0 && <div key={stage.step} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-sm"><span>{stage.label}</span><span className="font-semibold tabular-nums">{metrics.stages[index]}</span></div>
          <progress className="h-2 w-full accent-blue-600" aria-label={stage.label} value={metrics.stages[index]} max={Math.max(metrics.total, 1)} />
        </div>)}
        {metrics.total === 0 && <p className="text-sm text-[var(--text-muted)]">No stories in this date range.</p>}
      </Card>
      <Card className="space-y-4 p-4">
        <SectionTitle icon={<ClipboardList className="h-5 w-5 text-blue-600 dark:text-blue-300" />} title="Format and task breakdown" />
        {metrics.total>0 && <div role="img" aria-label={metrics.shorts+" shorts and "+metrics.longs+" long videos"} className="flex h-3 overflow-hidden rounded-full">
          <span className="bg-orange-600" style={{width:100*metrics.shorts/metrics.total+"%"}}/>
          <span className="flex-1 bg-violet-600"/>
        </div>}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3"><p className="text-xl font-bold">{metrics.shorts}</p><p className="text-sm text-orange-800 dark:text-orange-300">Shorts</p></div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3"><p className="text-xl font-bold">{metrics.longs}</p><p className="text-sm text-violet-800 dark:text-violet-300">Long-form</p></div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3"><p className="text-xl font-bold">{metrics.openTasks}</p><p className="text-sm">Open tasks</p></div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3"><p className="text-xl font-bold">{metrics.review}</p><p className="text-sm">Awaiting review</p></div>
        </div>
          {metrics.tasks>0 ? <div><div className="flex justify-between gap-2 text-sm"><span>Tasks completed</span><strong>{metrics.tasks - metrics.openTasks}/{metrics.tasks}</strong></div><progress className="h-2 w-full accent-emerald-600" aria-label="Completed tasks" value={metrics.tasks - metrics.openTasks} max={Math.max(metrics.tasks, 1)} /></div> : <p className="text-sm">No tasks assigned.</p>}
      </Card>
    </div>

    <Card className="scroll-mt-20 space-y-4 p-4" id="deadlines">
      <div className="flex flex-wrap items-center justify-between gap-2"><SectionTitle icon={<CalendarDays className="h-5 w-5 text-blue-600 dark:text-blue-300" />} title="Deadline alerts" /><div className="flex flex-wrap gap-2"><Badge variant="red">{overdue.length} overdue</Badge><Badge variant="amber">{upcoming.length} next 7 days</Badge></div></div>
      <p className="text-xs text-[var(--text-muted)]">All visible stories and open tasks, independent of the report period. Reviewed while the app is open.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter deadlines">{(["all", "overdue", "upcoming"] as const).map((filter) => <button type="button" key={filter} aria-pressed={deadlineFilter === filter} onClick={() => setDeadlineFilter(filter)} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold capitalize ${deadlineFilter === filter ? "border-blue-600 bg-blue-600 text-white" : "border-[var(--border-card)]"}`}>{filter}</button>)}</div>
      {filtered.length === 0 && <p className="rounded-xl bg-[var(--bg-elevated)] p-3 text-sm">No matching deadlines.</p>}
      <ul className="space-y-2">{filtered.map((item) => <li key={item.id}><Link href={`/stories/${encodeURIComponent(item.storyId)}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] p-3 hover:border-blue-500"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{item.title}</p><p className="text-xs text-[var(--text-muted)]">{item.kind} · {item.owner} · {displayDate(item.date)}</p></div><Badge variant={item.daysLeft < 0 ? "red" : item.daysLeft === 0 ? "amber" : "default"}>{deadlineLabel(item.daysLeft)}</Badge></Link></li>)}</ul>
      {pendingReviews.length > 0 && <div className="space-y-2 rounded-xl bg-[var(--bg-elevated)] p-3"><h3 className="text-sm font-semibold">Video reviews needing attention</h3>{pendingReviews.map((story) => <Link key={story.id} href="/production" className="flex min-h-11 items-center justify-between gap-2 text-sm"><span className="break-words">{story.title}</span><Badge variant={story.videoReview?.status === "Needs Revision" ? "red" : "amber"}>{story.videoReview?.status}</Badge></Link>)}</div>}
    </Card></>}
    {tab==="Team" && (
    <Card className="space-y-3 p-4">
      <SectionTitle icon={<Users className="h-5 w-5 text-blue-600 dark:text-blue-300" />} title="Team workload report" />
      <p className="text-xs text-[var(--text-muted)]">Counts are based on story ownership and task assignment in the selected cohort. These are workload indicators, not individual performance scores.</p>
      {metrics.team.length === 0 && <p className="text-sm text-[var(--text-muted)]">No team workload for this selection.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metrics.team.map((person) => <div key={person.name} className="space-y-2 rounded-xl border border-[var(--border-card)] p-3">
        <h3 className="font-semibold">{person.name}</h3>
        <dl className="grid grid-cols-2 gap-2 text-sm"><dt className="text-[var(--text-muted)]">Owned stories</dt><dd className="text-right font-semibold">{person.stories}</dd><dt className="text-[var(--text-muted)]">Completed</dt><dd className="text-right font-semibold">{person.completed}</dd><dt className="text-[var(--text-muted)]">Assigned tasks</dt><dd className="text-right font-semibold">{person.tasks}</dd><dt className="text-[var(--text-muted)]">Open tasks</dt><dd className="text-right font-semibold">{person.open}</dd></dl>
      </div>)}</div>
    </Card>)}
    {tab==="Activity" && (
    <Card className="space-y-3 p-4">
      <SectionTitle icon={<History className="h-5 w-5 text-blue-600 dark:text-blue-300" />} title="Workspace activity history" />
      <p className="text-xs text-[var(--text-muted)]">Recent actions on this browser only. Not a shared cloud audit log.</p>
      <label className={labelClass}>Search activity<input className={inputClass} value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} placeholder="Action, module or user" /></label>
      {activity.length === 0 && <p className="text-sm text-[var(--text-muted)]">No matching local activity.</p>}
      <ul className="divide-y divide-[var(--border-card)]">{activity.slice(0,activityLimit).map((entry) => <li key={entry.id} className="py-3"><p className="break-words text-sm font-semibold">{entry.action}</p><p className="text-xs text-[var(--text-muted)]">{entry.actor || "Legacy entry"} · {entry.module} · {new Date(entry.timestamp).toLocaleString()}</p></li>)}</ul>
      {activity.length>activityLimit && <button className={secondaryBtnClass} onClick={()=>setActivityLimit(n=>n+6)}>Show more activity</button>}
    </Card>)}
  </div>;
}
