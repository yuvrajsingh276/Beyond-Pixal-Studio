"use client";

import { PublishingSync } from "@/components/PublishingSync";
import { StudioImage } from "@/components/StudioImage";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Copy,
  Eye,
  Film,
  Image as ImageIcon,
  Mic,
  PlaySquare,
  RotateCcw,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import { getFormatTheme } from "@/lib/formatColors";
import { STORY_PRODUCTION_STEPS, getProductionPercent } from "@/lib/productionSteps";
import { findBlueprintForStory, readBlueprints } from "@/lib/blueprintStorage";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  SampleBadge,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { BorderGlow } from "@/components/reactbits";

function StoryDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    state,
    hydrated,
    isStoryCompleted,
    setEpisodeCompleted,
    setStoryProductionStep,
    deleteStory,
    canEdit,
    isAdmin,
    currentUser,
    isVisibleToViewer,
  } = useStudio();
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const rawStory = state.stories.find((s) => s.id === params?.id);
  const story = rawStory && isVisibleToViewer(rawStory.createdBy) ? rawStory : undefined;

  const matchingBp = useMemo(() => {
    if (!hydrated || !story || typeof window === "undefined") return null;
    try { return findBlueprintForStory(readBlueprints(), story) ?? null; }
    catch { return null; }
  }, [hydrated, story]);

  const handleCopy = async (key: string, val: string) => {
    if (!val) return;
    await navigator.clipboard.writeText(val);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-[var(--bg-card)]" />
        <div className="h-64 rounded-[20px] bg-[var(--bg-card)]" />
      </div>
    );
  }

  if (!story) {
    return (
      <EmptyState
        icon={<Film className="h-6 w-6" />}
        title="Video not found"
        description="This video story could not be found in your workspace."
        action={
          <Link href="/" className={secondaryBtnClass}>
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard Calendar
          </Link>
        }
      />
    );
  }

  const completed = isStoryCompleted(story.id);
  const fullNarration =
    matchingBp?.script.fullNarration || story.fullScript || story.logline || "";
  const hookText = matchingBp?.script.hook || "";
  const wordCount = fullNarration.trim() ? fullNarration.trim().split(/\s+/).length : 0;
  const readMins = Math.max(1, Math.round(wordCount / 130));

  const scenesToDisplay = matchingBp
    ? matchingBp.parts.flatMap((p) =>
        p.scenes.map((sc) => ({
          id: sc.id,
          sceneNumber: sc.sceneNumber,
          title: sc.title,
          durationSeconds: sc.durationSeconds,
          visual: sc.visualDescription,
          camera: sc.cameraMovement,
          audio: sc.soundDesign.backgroundMusic || sc.soundDesign.soundEffects,
          method: sc.productionMethod,
          start: sc.startTimestamp,
          end: sc.endTimestamp,
        }))
      )
    : story.scenes.map((sc) => ({
        id: sc.id,
        sceneNumber: sc.sceneNumber,
        title: `Scene ${sc.sceneNumber}`,
        durationSeconds: sc.durationSeconds,
        visual: sc.visualDirection,
        camera: sc.camera,
        audio: sc.audio,
        method: "Blender 3D",
        start: "",
        end: "",
      }));

  const ytTitle =
    matchingBp?.publishing.videoTitle || `${story.title} (3D Simulation) | Hinglish`;
  const ytAltTitles = matchingBp?.publishing.alternativeTitles || "";
  const ytDesc =
    matchingBp?.publishing.description ||
    story.logline ||
    "Think Beyond. See in 3D.";
  const ytTags =
    matchingBp?.publishing.tags ||
    `${story.title.toLowerCase()}, hinglish, 3d animation, beyond pixels studio`;
  const ytHashtags =
    matchingBp?.publishing.hashtags || "#beyondpixels #3danimation #hinglish";
  const ytPlaylist = matchingBp?.publishing.playlist || "What If? — 3D Simulations";
  const ytStatus = completed ? "Marked published" : "Scheduled";
  const thumbPrompt = matchingBp?.publishing.thumbnailPrompt || "";
  const thumbUrl = matchingBp?.publishing.thumbnailDataUrl;

  const blenderBriefText = [
    `TITLE: ${story.title}`,
    `FORMAT: ${story.format === "Long-form" ? "Long Video" : "Short Video"}`,
    `SUMMARY / CONCEPT:\n${matchingBp?.fullConcept || matchingBp?.shortDescription || story.logline || "N/A"}`,
    hookText ? `HOOK:\n${hookText}` : "",
    `FULL NARRATION:\n${fullNarration || "N/A"}`,
    `VISUAL STYLE & SCENES (${scenesToDisplay.length}):\n${
      scenesToDisplay.length > 0
        ? scenesToDisplay
            .map(
              (sc) =>
                `Scene ${sc.sceneNumber} — ${sc.title} (${sc.durationSeconds}s | Style: ${sc.method}${
                  sc.camera ? ` | Camera: ${sc.camera}` : ""
                }${sc.audio ? ` | Audio: ${sc.audio}` : ""})\nVisual: ${sc.visual || "N/A"}`
            )
            .join("\n\n")
        : story.visualDirectionNotes || "Blender 3D Animation"
    }`,
    story.blenderCgiRequirements ? `BLENDER CGI NOTES:\n${story.blenderCgiRequirements}` : "",
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className={secondaryBtnClass + " min-h-[40px] px-3.5 text-xs"}>
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard Calendar
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("blender", blenderBriefText)}
            className={secondaryBtnClass + " min-h-[40px] px-3.5 text-xs"}
            title="Copy summary, narration & visual style for Blender AI"
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedField === "blender" ? "Copied for Blender!" : "Copy for Blender AI"}
          </button>
          <Link
            href={`/stories?${matchingBp ? `blueprint=${encodeURIComponent(matchingBp.id)}` : `code=${encodeURIComponent(story.code)}`}` }
            className={secondaryBtnClass + " min-h-[40px] px-3.5 text-xs"}
          >
            Edit in New Story
          </Link>
          {canEdit && (isAdmin || !story.createdBy || story.createdBy === currentUser) && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${story.title}" permanently?`)) {
                  deleteStory(story.id);
                  router.push("/");
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#DC2626]/35 bg-[#DC2626]/8 px-3.5 text-xs font-semibold text-[#DC2626] transition hover:bg-[#DC2626]/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Video
            </button>
          )}
        </div>
      </div>

      <PageHeader
        title={story.title}
        subtitle="Structured exactly like New Story: Story Concept · Full Narration & Visuals · YouTube Details."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="blue">{story.code}</Badge>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getFormatTheme(story.format).badgeClass}`}
            >
              {story.format === "Long-form" ? (
                <span className="inline-flex items-center gap-1">
                  <Film className="h-3 w-3" /> Long Video
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="h-3 w-3" /> Short Video
                </span>
              )}
            </span>
            <Badge variant={completed ? "default" : "green"}>
              {completed ? "Completed" : "Upcoming"}
            </Badge>
            {story.isSample && <SampleBadge />}
          </div>
        }
      />

      {/* 1. TOP: STORY KYA HAI (Story Concept) */}
      <BorderGlow>
        <Card className="p-5 sm:p-6 border-0 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#2769E8]" />
            <span className="font-heading text-sm font-bold uppercase tracking-wider text-[#2769E8] dark:text-[#93C5FD]">
              Story Kya Hai (Story Concept)
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Story Title</label>
              <input className={inputClass + " font-heading font-semibold"} readOnly value={story.title} />
            </div>
            <div>
              <label className={labelClass}>Category & Target Audience</label>
              <input
                className={inputClass}
                readOnly
                value={`${story.pillar} — ${story.targetAudience}`}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Story Concept / Summary</label>
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--text-primary)] leading-relaxed">
              {matchingBp?.fullConcept || story.logline || "No concept summary added."}
            </div>
          </div>
        </Card>
      </BorderGlow>

      {/* 2. MIDDLE SPLIT: LEFT PURA NARRATION | RIGHT VISUAL KYA-KYA AAYEGA */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: PURA NARRATION */}
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-[#2769E8]" />
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Pura Narration (Full Script)
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {wordCount} words · ~{readMins} min read
            </span>
          </div>

          {hookText && (
            <div>
              <label className={labelClass}>Hook (Opening Line)</label>
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3 text-sm text-[var(--text-primary)]">
                {hookText}
              </div>
            </div>
          )}

          <div>
            <label className={labelClass}>Full Narration Script</label>
            <div className="min-h-[300px] max-h-[440px] overflow-y-auto rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-4 text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
              {fullNarration || "No narration written yet."}
            </div>
          </div>
        </Card>

        {/* RIGHT: VISUAL KYA-KYA AAYEGA */}
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#3924A5] dark:text-[#BEB2FF]" />
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Visual Kya-Kya Aayega ({scenesToDisplay.length} Scenes)
              </h2>
            </div>
          </div>

          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {scenesToDisplay.map((sc) => (
              <div
                key={sc.id}
                className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2769E8] font-mono text-xs font-bold text-white">
                      {sc.sceneNumber}
                    </span>
                    <span className="font-heading text-sm font-bold text-[var(--text-primary)]">
                      {sc.title}
                    </span>
                  </div>
                  <Badge variant="indigo">{sc.method}</Badge>
                </div>

                <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                  {sc.visual || "No visual description added."}
                </p>

                <div className="flex flex-wrap gap-3 font-mono text-[11px] text-[var(--text-muted)]">
                  <span>{sc.durationSeconds}s</span>
                  {sc.camera && <span>· Cam: {sc.camera}</span>}
                  {sc.audio && <span>· Audio: {sc.audio}</span>}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 3. BOTTOM: YOUTUBE DETAILS */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-3">
          <div className="flex items-center gap-2">
            <PlaySquare className="h-5 w-5 text-[#DC2626]" />
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              YouTube Details (Title, Description, Tags & Thumbnail)
            </h2>
          </div>
          <Badge variant="blue">{ytStatus}</Badge>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>YouTube Video Title</label>
                <button
                  type="button"
                  onClick={() => handleCopy("title", ytTitle)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === "title" ? "Copied!" : "Copy"}
                </button>
              </div>
              <input className={inputClass} readOnly value={ytTitle} />
            </div>

            {ytAltTitles && (
              <div>
                <label className={labelClass}>Alternative Titles</label>
                <input className={inputClass} readOnly value={ytAltTitles} />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>YouTube Description</label>
                <button
                  type="button"
                  onClick={() => handleCopy("desc", ytDesc)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === "desc" ? "Copied!" : "Copy"}
                </button>
              </div>
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--text-primary)] whitespace-pre-wrap">
                {ytDesc}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={labelClass + " mb-0"}>Tags</label>
                  <button
                    type="button"
                    onClick={() => handleCopy("tags", ytTags)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#93C5FD] hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === "tags" ? "Copied!" : "Copy"}
                  </button>
                </div>
                <input className={inputClass + " text-xs"} readOnly value={ytTags} />
              </div>
              <div>
                <label className={labelClass}>Hashtags</label>
                <input className={inputClass + " text-xs"} readOnly value={ytHashtags} />
              </div>
              <div>
                <label className={labelClass}>Playlist</label>
                <input className={inputClass + " text-xs"} readOnly value={ytPlaylist} />
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-4">
            <label className={labelClass}>Thumbnail Preview</label>
            {thumbUrl ? (
              <StudioImage
                src={thumbUrl}
                alt="Thumbnail"
                className="aspect-video w-full rounded-xl object-cover border border-[var(--border-card)]"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
                <ImageIcon className="mb-1.5 h-6 w-6 text-[#2769E8]" />
                <span>1280 × 720 Thumbnail</span>
              </div>
            )}
            {thumbPrompt && (
              <div>
                <label className={labelClass}>Thumbnail AI Prompt</label>
                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-muted)]">
                  {thumbPrompt}
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* 4. PRODUCTION STATUS BAR */}
      {(() => {
        const currentStep = completed ? 6 : Math.max(1, Math.min(6, story.productionStep ?? 1));
        const pct = getProductionPercent(currentStep, completed);
        const fmtTheme = getFormatTheme(story.format);
        const currentStepObj = STORY_PRODUCTION_STEPS[currentStep - 1] ?? STORY_PRODUCTION_STEPS[0];
        return (
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-heading text-sm font-bold text-[var(--text-primary)]">
                    Production Status Pipeline
                  </span>
                  <Badge variant={completed ? "green" : "blue"}>
                    {currentStepObj.label}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Click any stage as you progress: {currentStepObj.description}
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-[var(--text-primary)]">
                {pct}%
              </span>
            </div>

            {/* Continuous Progress Bar */}
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)] border border-[var(--border-card)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: completed
                    ? "#16A34A"
                    : fmtTheme.isShort
                    ? "var(--format-short)"
                    : "var(--format-long)",
                }}
              />
            </div>

            {/* 6 Clickable Stages */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {STORY_PRODUCTION_STEPS.map((st) => {
                const done = currentStep >= st.step;
                const isCurrent = currentStep === st.step;
                return (
                  <button
                    key={st.step}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      if (st.step===6 && !completed && !window.confirm("Confirm this video is already published. This does not upload it.")) return;
                      if (completed && st.step<6 && !window.confirm("Return this video to production? YouTube is unchanged.")) return;
                      setStoryProductionStep(story.id, st.step);
                    }}
                    className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition ${
                      done
                        ? completed
                          ? "border-[#16A34A]/40 bg-[#16A34A]/10 text-[#15803D] dark:text-[#86EFAC]"
                          : fmtTheme.isShort
                          ? "border-[#F97316]/45 bg-[#F97316]/12 text-[#C2410C] dark:text-[#FDBA74]"
                          : "border-[#7C3AED]/45 bg-[#7C3AED]/12 text-[#6D28D9] dark:text-[#DDD6FE]"
                        : "border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[#2563EB]/40"
                    } ${isCurrent ? "ring-1 ring-current" : ""}`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold">
                        STEP {st.step}
                      </span>
                      {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                    </div>
                    <span className="text-xs font-semibold leading-tight">
                      {st.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        );
      })()}

      <PublishingSync key={story.id} story={story} link={matchingBp?.publishing.youtubeUrl} completed={completed}/>
            {/* Bottom Action: YouTube SEO & Upload / Mark as Uploaded */}
      {canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <Link
            href={`/youtube-analysis/${encodeURIComponent(`story_${story.id}`)}?owner=${encodeURIComponent(
              story.createdBy === "Advit" ? "Advit" : "Shuvashish"
            )}`}
            className={completed ? secondaryBtnClass : primaryBtnClass}
          >
            <PlaySquare className="h-4 w-4" />
            YouTube SEO
          </Link>
          {completed ? (
            <>
              <span className="gk-btn-whatsapp pointer-events-none">
                <CheckCircle2 className="h-4 w-4" />
                Marked published
              </span>
              <button
                type="button"
                onClick={() => setEpisodeCompleted(story.id, false)}
                className={secondaryBtnClass}
              >
                <RotateCcw className="h-4 w-4" />
                Move back to Upcoming
              </button>
            </>
          ) : (
            <button
              type="button"
            onClick={() => { if(window.confirm("Confirm this video is already published. This does not upload it.")) setEpisodeCompleted(story.id, true); }}
              className={secondaryBtnClass}
            >
              <CheckCircle2 className="h-4 w-4" />
            Mark published
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function StoryDetailPage() {
  return (
    <Suspense fallback={null}>
      <StoryDetailContent />
    </Suspense>
  );
}
