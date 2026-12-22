"use client";

import { useMemo, useState } from "react";
import {StoryCover,useStoryCovers} from "@/components/StoryCover";
import {displayDate} from "@/lib/displayDate";
import Link from "next/link";
import { CheckCircle2, ClipboardList, Film, SlidersHorizontal, Plus, Search } from "lucide-react";
import { uid, useStudio } from "@/context/StudioContext";
import { Modal, Badge, Card, EmptyState, PageHeader, inputClass, labelClass, primaryBtnClass, secondaryBtnClass } from "@/components/ui/StudioUI";
import { STORY_PRODUCTION_STEPS, getProductionPercent } from "@/lib/productionSteps";
import { MAX_STORY_TASKS, nextVideoReview, storyMatches, workflowStep } from "@/lib/productionWorkflow";
import type { Story, StoryWorkflowTask, VideoReview } from "@/types/studio";

const VIEWS = ["Stories", "Kanban", "Team tasks", "Video review"] as const;
type View = typeof VIEWS[number];

function StoryMeta({ story, completed }: { story: Story; completed: boolean }) {
  const step = workflowStep(story, completed);
  const progress = getProductionPercent(step, completed);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Badge variant={story.format === "Short" ? "amber" : "purple"}>{story.format}</Badge>
        <Badge variant={completed ? "green" : "blue"}>{STORY_PRODUCTION_STEPS[step - 1].shortLabel}</Badge>
      </div>
      <p className="text-xs text-[var(--text-muted)]">{story.createdBy || "Yuvraj"} · Upload {displayDate(story.uploadDate) || "not scheduled"}</p>
      <div className="flex items-center gap-2">
        <progress aria-label={`Production progress for ${story.title}`} value={progress} max={100} className="h-2 min-w-0 flex-1 accent-blue-600" />
        <span className="text-xs font-semibold tabular-nums">{progress}%</span>
      </div>
    </>
  );
}

function TaskEditor({ story, currentUser, onAdd, onToggle }: {
  story: Story;
  currentUser: string;
  onAdd: (task: StoryWorkflowTask) => void;
  onToggle: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState(story.createdBy || "Yuvraj");
  const [dueDate, setDueDate] = useState(story.makeByDate || story.uploadDate || "");
  const tasks = story.workflowTasks ?? [];
  const assignees = [...new Set([story.createdBy || "Yuvraj", "Yuvraj"])];
  return (
    <Card className="space-y-4 p-4">
      <h2 className="font-heading text-lg font-bold">{story.title}</h2>
      <p className="text-sm text-[var(--text-muted)]">{tasks.filter((task) => task.completed).length} of {tasks.length} tasks completed</p>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim() || !dueDate || tasks.length >= MAX_STORY_TASKS) return;
        onAdd({ id: uid("workflow-task"), title: title.trim(), assignee, dueDate, completed: false });
        setTitle("");
      }}>
        <label className={labelClass}>Task title<input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>Assignee<select value={assignee} onChange={(event) => setAssignee(event.target.value)} className={inputClass}>{assignees.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label className={labelClass}>Due date<input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={inputClass} /></label>
        </div>
        <button type="submit" disabled={tasks.length >= MAX_STORY_TASKS || !title.trim() || !dueDate} className={primaryBtnClass}><Plus className="h-4 w-4" /> Add task</button>
        {tasks.length >= MAX_STORY_TASKS && <p className="text-sm" role="status">This story has reached its task limit.</p>}
      </form>
      {tasks.length === 0 && <p className="text-sm text-[var(--text-muted)]">No tasks yet. Add the first production task.</p>}
      <ul className="space-y-2">
        {tasks.map((task) => (
          <li key={task.id} className="flex min-h-11 items-center gap-3 rounded-xl border border-[var(--border-card)] p-3">
            <input aria-label={`Complete ${task.title}`} type="checkbox" checked={task.completed} onChange={() => onToggle(task.id)} className="h-5 w-5 shrink-0 accent-blue-600" />
            <div className="min-w-0 flex-1">
              <p className={`break-words text-sm font-semibold ${task.completed ? "line-through" : ""}`}>{task.title}</p>
              <p className="text-xs text-[var(--text-muted)]">{task.assignee}{task.assignee === currentUser ? " (You)" : ""} · Due {task.dueDate}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-[var(--text-muted)]">Tasks stay within the story’s channel; its owner and workspace admin can manage them.</p>
    </Card>
  );
}

function ReviewEditor({ story, isAdmin, onReview }: {
  story: Story;
  isAdmin: boolean;
  onReview: (status: VideoReview["status"], note: string) => void;
}) {
  const [note, setNote] = useState("");
  const review = story.videoReview;
  const canSubmit = !review || review.status === "Needs Revision";
  const canDecide = isAdmin && review?.status === "In Review";
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold">{story.title}</h2>
        <Badge variant={review?.status === "Approved" ? "green" : review?.status === "Needs Revision" ? "red" : "default"}>{review?.status || "Not submitted"}</Badge>
      </div>
      {review && (
        <div className="rounded-xl bg-[var(--bg-elevated)] p-3 text-sm">
          <p className="font-semibold">{review.by} · {review.updatedAt.slice(0, 10)}</p>
          {review.note && <p className="mt-1 whitespace-pre-wrap break-words text-[var(--text-muted)]">{review.note}</p>}
        </div>
      )}
      <Link href={`/stories/${encodeURIComponent(story.id)}`} className={secondaryBtnClass}>Open video details</Link>
      {(canSubmit || canDecide) && (
        <div className="space-y-2">
          <label className={labelClass}>Review note<textarea rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} className={inputClass} placeholder="Video link, context or requested changes" /></label>
          <div className="flex flex-wrap gap-2">
            {canSubmit && <button className={primaryBtnClass} onClick={() => { onReview("In Review", note); setNote(""); }}>Submit for review</button>}
            {canDecide && <><button className={primaryBtnClass} onClick={() => { onReview("Approved", note); setNote(""); }}>Approve video</button><button disabled={!note.trim()} className={secondaryBtnClass} onClick={() => { onReview("Needs Revision", note); setNote(""); }}>Request changes</button></>}
          </div>
        </div>
      )}
      {review?.status === "In Review" && !isAdmin && <p className="text-sm text-[var(--text-muted)]">Waiting for the workspace admin to review.</p>}
      <p className="text-xs text-[var(--text-muted)]">Review tracks a manual decision. It does not upload or publish to YouTube.</p>
    </Card>
  );
}

export default function ProductionWorkspacePage() {
  const { state, hydrated, isVisibleToViewer, isStoryCompleted, isAdmin, currentUser, setAdminViewFilter, updateState, setStoryProductionStep, setEpisodeCompleted } = useStudio();
  const cover=useStoryCovers();
  const [filters,setFilters]=useState(false);
  const [more,setMore]=useState<Story|null>(null);
  const [view, setView] = useState<View>("Stories");
  const [query, setQuery] = useState("");
  const [format, setFormat] = useState("All");
  const [status, setStatus] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const visible = useMemo(() => state.stories.filter((story) => isVisibleToViewer(story.createdBy)), [state.stories, isVisibleToViewer]);
  const stories = visible.filter((story) => storyMatches(story, query) && (format === "All" || story.format === format) &&
    (status === "All" || (status === "Completed" ? isStoryCompleted(story.id) : !isStoryCompleted(story.id))));
  const ordered = [...stories].sort((a, b) => (a.uploadDate || "9999").localeCompare(b.uploadDate || "9999") || a.title.localeCompare(b.title));
  const selected = ordered.find((story) => story.id === selectedId) ?? ordered[0];
  const active = visible.filter((story) => !isStoryCompleted(story.id)).length;
  const reviewCount = visible.filter((story) => story.videoReview?.status === "In Review").length;
  const pendingTasks = visible.reduce((sum, story) => sum + (story.workflowTasks ?? []).filter((task) => !task.completed).length, 0);
  const changeStory = (storyId: string, update: (story: Story) => Story, action: string) => {
    updateState((prev) => ({ ...prev, stories: prev.stories.map((story) =>
      story.id === storyId && (isAdmin || (story.createdBy || "Yuvraj") === currentUser)
        ? { ...update(story), updatedAt: new Date().toISOString() } : story) }),
    { action, module: "Production Workspace", target: storyId });
  };
  if (!hydrated) return <p role="status" className="p-4 text-sm">Loading production workspace…</p>;
  return (
    <div className="space-y-4">
      <PageHeader title="Production Workspace" subtitle="Plan, assign and review videos." actions={<div className="flex flex-wrap gap-2">
        <Link href="/stories" className={primaryBtnClass}><Plus className="h-4 w-4"/>New Story</Link>
          <Link href="/import-story" className={secondaryBtnClass}>Import Story</Link>
        <Link className={secondaryBtnClass} href="/completed">Completed ({visible.length-active})</Link>
      </div>}/>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[[visible.length, "Stories"], [active, "In production"], [pendingTasks, "Open tasks"], [reviewCount, "Awaiting review"]].map(([value, label]) => (
          <Card key={label} className="p-3"><p className="text-xl font-bold tabular-nums">{value}</p><p className="text-xs text-[var(--text-muted)]">{label}</p></Card>
        ))}
      </div>
      <Card className="space-y-4 p-3 sm:p-4">
        <div className="studio-switch" role="group" aria-label="Workspace view">
          {VIEWS.map(item=><button type="button" key={item} aria-label={item} aria-pressed={view===item} onClick={()=>setView(item)}>{item==="Team tasks"?"Tasks":item==="Video review"?"Review":item}</button>)}
        </div>
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Search stories</span><Search aria-hidden="true" className="absolute left-3 top-3.5 size-4"/><input value={query} onChange={e=>setQuery(e.target.value)} className={inputClass+" pl-9"} placeholder="Search stories"/></label>
          <button className={secondaryBtnClass} onClick={()=>setFilters(true)}><SlidersHorizontal size={16}/>Filters{(format!=="All"||status!=="All")?" •":""}</button>
        </div>
        <Modal open={filters} onClose={()=>setFilters(false)} title="Filter stories">
        <div className="space-y-4">
          <label className={labelClass}>Format<select aria-label="Video format" value={format} onChange={(event) => setFormat(event.target.value)} className={inputClass}><option>All</option><option>Short</option><option>Long-form</option></select></label>
          <label className={labelClass}>Production status<select aria-label="Production status" value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass}><option>All</option><option>In production</option><option>Completed</option></select></label>
          <div className="flex flex-wrap gap-2"><button className={secondaryBtnClass} onClick={()=>{setFormat("All");setStatus("All");}}>Clear filters</button><button className={primaryBtnClass} onClick={()=>setFilters(false)}>Show results ({ordered.length})</button></div>
        </div></Modal>
        <Modal open={!!more} onClose={()=>setMore(null)} title="Story actions">
          {more && <div className="grid gap-3"><strong>{more.title}</strong>
            {["Team tasks","Video review"].map(v=><button key={v} className={secondaryBtnClass} onClick={()=>{setSelectedId(more.id);setView(v as View);setMore(null);}}>{v}</button>)}
          </div>}
        </Modal>
      </Card>
      {ordered.length === 0 ? <EmptyState icon={<Film className="h-6 w-6" />} title="No matching stories" description="Change the filters or schedule a story from the story editor." action={<button onClick={() => { setQuery(""); setFormat("All"); setStatus("All"); }} className={secondaryBtnClass}>Clear filters</button>} /> : (
        <>
          {view === "Stories" && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ordered.map((story) => (
            <Card key={story.id} className="flex flex-col gap-3 p-4">
          <StoryCover src={cover(story)}/>
              <p className="text-xs font-medium text-[var(--text-muted)]">{story.code}</p>
              <Link className="break-words font-heading text-base font-bold hover:underline" href={`/stories/${encodeURIComponent(story.id)}`}>{story.title}</Link>
              <StoryMeta story={story} completed={isStoryCompleted(story.id)} />
          <div className="mt-auto flex flex-wrap gap-2">
            <Link className={secondaryBtnClass+" flex-1"} href={"/stories/"+encodeURIComponent(story.id)}>Open story</Link>
            {"packageProject" in story && <Link className={secondaryBtnClass} href={"/import-story?story="+encodeURIComponent(story.id)}>Assets & shots</Link>}
            {(story.createdBy==="Shuvashish"||story.createdBy==="Advit") && <Link className={secondaryBtnClass}
              onClick={()=>{if(isAdmin && (story.createdBy==="Shuvashish"||story.createdBy==="Advit")) setAdminViewFilter(story.createdBy);}}
              href={story.blueprintId?"/stories?blueprint="+encodeURIComponent(story.blueprintId):"/stories?code="+encodeURIComponent(story.code)}>Edit</Link>}
            <button className={secondaryBtnClass} aria-label={"More actions for "+story.title} onClick={()=>setMore(story)}>•••</button>
          </div>
            </Card>
          ))}</div>}
          {view === "Kanban" && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Production Kanban board">
            {STORY_PRODUCTION_STEPS.map((stage) => {
              const column = ordered.filter((story) => workflowStep(story, isStoryCompleted(story.id)) === stage.step);
              return <section key={stage.step} className="space-y-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3">
                <div className="flex items-center justify-between gap-2"><h2 className="font-heading text-sm font-bold">{stage.step}. {stage.label}</h2><Badge>{column.length}</Badge></div>
                {!column.length && <p className="text-xs text-[var(--text-muted)]">No stories at this stage.</p>}
                {column.map((story) => <Card key={story.id} className="space-y-3 p-3">
                  <Link href={`/stories/${encodeURIComponent(story.id)}`} className="break-words text-sm font-bold hover:underline">{story.title}</Link>
                  <StoryMeta story={story} completed={isStoryCompleted(story.id)} />
                  {stage.step < 6 ? <><label className={labelClass}>Move production stage<select className={inputClass} value={stage.step} onChange={(event) => setStoryProductionStep(story.id, Number(event.target.value))}>
                    {STORY_PRODUCTION_STEPS.filter((step) => step.step < 6).map((step) => <option key={step.step} value={step.step}>{step.label}</option>)}
                  </select></label>
                  {stage.step === 5 && <button className={secondaryBtnClass + " w-full"} onClick={() => { if (window.confirm("Mark this video as already published? This does not upload it to YouTube.")) setEpisodeCompleted(story.id, true); }}><CheckCircle2 className="h-4 w-4" /> Mark published</button>}</> : <Link href={`/stories/${encodeURIComponent(story.id)}`} className={secondaryBtnClass + " w-full"}>View published story</Link>}
                </Card>)}
              </section>;
            })}
          </div>}
          {(view === "Team tasks" || view === "Video review") && selected && (
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <Card className="space-y-2 p-3">
                <div className="flex items-center gap-2"><ClipboardList className="h-4 w-4" aria-hidden="true" /><h2 className="font-heading text-sm font-bold">Select a story</h2></div>
                {ordered.map((story) => <button type="button" key={story.id} aria-pressed={selected.id === story.id} onClick={() => setSelectedId(story.id)} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-sm ${selected.id === story.id ? "border-blue-600 bg-blue-500/10" : "border-[var(--border-card)]"}`}>
                  <span className="min-w-0 break-words font-semibold">{story.title}</span>
                  <Badge>{view === "Team tasks" ? `${(story.workflowTasks ?? []).filter((task) => task.completed).length}/${(story.workflowTasks ?? []).length}` : story.videoReview?.status || "Not submitted"}</Badge>
                </button>)}
              </Card>
              {view === "Team tasks" ? <TaskEditor key={selected.id} story={selected} currentUser={currentUser}
                onAdd={(task) => changeStory(selected.id, (story) => (story.workflowTasks ?? []).length >= MAX_STORY_TASKS ? story : { ...story, workflowTasks: [...(story.workflowTasks ?? []), task] }, "Added production task")}
                onToggle={(id) => changeStory(selected.id, (story) => ({ ...story, workflowTasks: (story.workflowTasks ?? []).map((task) => task.id === id ? { ...task, completed: !task.completed } : task) }), "Updated production task")} />
                : <ReviewEditor key={selected.id} story={selected} isAdmin={isAdmin} onReview={(next, note) => changeStory(selected.id, (story) => {
                  const review = nextVideoReview(story.videoReview, next, currentUser, isAdmin, note, new Date().toISOString());
                  return review ? { ...story, videoReview: review } : story;
                }, `Video review: ${next}`)} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
