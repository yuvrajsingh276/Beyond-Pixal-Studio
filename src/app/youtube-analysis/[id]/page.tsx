"use client";

import { StudioImage } from "@/components/StudioImage";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Save,
  Video,
  Plus,
  X,
  Copy,
  Check,
  Eye,
  ThumbsUp,
  MessageSquare,
  Film,
  Smartphone,
  History,
  TrendingUp,
} from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import { getFormatTheme } from "@/lib/formatColors";
import { scoreYouTubeSeo } from "@/lib/youtubeSeo";
import { loadSeoSnapshots, saveSeoSnapshot, SeoSnapshot } from "@/lib/youtubeSnapshot";
import { BlueprintStory } from "@/types/blueprint";
import { findBlueprintForStory, readBlueprints, writeBlueprints } from "@/lib/blueprintStorage";
import { VideoFormat } from "@/types/studio";
import {
  Badge,
  Card,
  EmptyState,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";

interface SeoSuggestion {
  optimizedTitle: string;
  alternativeTitles: string[];
  optimizedDescription: string;
  optimizedTags: string[];
  primaryKeywords: string[];
  improvements: string[];
}

export default function YouTubeVideoDetailPage() {
  const params = useParams<{ id: string }>();
  const rawId = decodeURIComponent(params?.id || "");
  const isYtSource = rawId.startsWith("yt_");
  const isStorySource = rawId.startsWith("story_");
  const entityId = isYtSource
    ? rawId.slice(3)
    : isStorySource
    ? rawId.slice(6)
    : rawId;

  const { state, hydrated, currentUser, isAdmin, supabaseConnected } = useStudio();
  const requestedOwner =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("owner")
      : null;
  const channelOwner: "Shuvashish" | "Advit" = isAdmin
    ? requestedOwner === "Advit"
      ? "Advit"
      : "Shuvashish"
    : currentUser === "Advit"
    ? "Advit"
    : "Shuvashish";

  const [loaded, setLoaded] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [format, setFormat] = useState<VideoFormat>("Long-form");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [privacyStatus, setPrivacyStatus] = useState<"public" | "unlisted" | "private">("private");
  const [stats, setStats] = useState({ views: 0, likes: 0, comments: 0 });

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<SeoSuggestion | null>(null);
  const [savingYt, setSavingYt] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<SeoSnapshot[]>([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setSnapshots(loadSeoSnapshots(rawId));
    });
    return () => {
      cancelled = true;
    };
  }, [rawId]);

  useEffect(() => {
    if (isYtSource) {
      let cancelled = false;
      fetch(
        `/api/youtube/videos?owner=${encodeURIComponent(channelOwner)}&video=${encodeURIComponent(entityId)}`,
        { cache: "no-store" }
      )
        .then((r) => r.json())
        .then((data) => {
          if (cancelled) return;
          const v = data?.videos?.[0];
          if (!v) {
            setNotFound(true);
          } else {
            setTitle(v.title || "");
            setDescription(v.description || "");
            setTags(Array.isArray(v.tags) ? v.tags : []);
            setThumbnail(v.thumbnail || "");
            setPrivacyStatus(v.privacyStatus || "private");
            setStats({
              views: Number(v.views || 0),
              likes: Number(v.likes || 0),
              comments: Number(v.comments || 0),
            });
            setFormat(
              (v.title || "").toLowerCase().includes("#shorts") ||
                (v.description || "").toLowerCase().includes("#shorts")
                ? "Short"
                : "Long-form"
            );
          }
          setLoaded(true);
        })
        .catch(() => {
          if (!cancelled) {
            setNotFound(true);
            setLoaded(true);
          }
        });
      return () => {
        cancelled = true;
      };
    }

    if (!hydrated) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const st = state.stories.find((s) => s.id === entityId);
      if (!st) {
        setNotFound(true);
        setLoaded(true);
        return;
      }
  
      let bp: BlueprintStory | null = null;
      if (typeof window !== "undefined") {
        try {
          bp = findBlueprintForStory(readBlueprints(), st) ?? null;
        } catch {
          // ignore
        }
      }
  
      setFormat(st.format);
      setTitle(bp?.publishing.videoTitle || st.title);
      setDescription(
        bp?.publishing.description || st.logline || st.fullScript?.slice(0, 500) || ""
      );
      setThumbnail(bp?.publishing.thumbnailDataUrl || "");
      const rawTags = bp?.publishing.tags || "";
      setTags(
        rawTags
          ? rawTags
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
          : [st.pillar.toLowerCase(), "beyond pixels studio", "3d animation", "hinglish"]
      );
      setLoaded(true);
  
    });
    return () => {
      cancelled = true;
    };
  }, [isYtSource, entityId, hydrated, state.stories, channelOwner]);

  const seoScore = useMemo(
    () => scoreYouTubeSeo({ title, description, tags, format }),
    [title, description, tags, format]
  );

  // Before -> After score preview when AI suggestions exist
  const projectedScore = useMemo(() => {
    if (!aiSuggestion) return null;
    return scoreYouTubeSeo({
      title: aiSuggestion.optimizedTitle || title,
      description: aiSuggestion.optimizedDescription || description,
      tags: aiSuggestion.optimizedTags?.length ? aiSuggestion.optimizedTags : tags,
      format,
    });
  }, [aiSuggestion, title, description, tags, format]);

  const theme = getFormatTheme(format);

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleGetAiSuggestions = async () => {
    setFeedback(null);
    setAiLoading(true);
    try {
      const res = await fetch("/api/youtube/seo-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, tags, format }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data.seo) {
        setAiSuggestion(data.seo);
        setFeedback({
          ok: true,
          msg: "AI suggestions ready! Apply individual sections or click Apply All.",
        });
      } else {
        setFeedback({ ok: false, msg: data?.error || "Failed to generate suggestions." });
      }
    } catch {
      setFeedback({ ok: false, msg: "Network error calling AI SEO optimizer." });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveToQueue = async () => {
    const snaps = saveSeoSnapshot({
      videoId: rawId,
      title,
      score: seoScore.totalScore,
      grade: seoScore.grade,
    description, tags:[...tags], privacyStatus,
      tagCount: tags.length,
      target: "queue",
    });
    if (!snaps.length) {setFeedback({ok:false,msg:"Could not save snapshot. Check device storage."});return;}
    setSnapshots(snaps);

    if (!isYtSource) {
      // SEO metadata belongs to the blueprint, not the story title.
      try {
        const st = state.stories.find((item) => item.id === entityId);
        if (!st || (!isAdmin && (st.createdBy || "Yuvraj") !== currentUser)) throw new Error("Story unavailable.");
        const list = readBlueprints();
        const bp = findBlueprintForStory(list, st);
        if (!bp) throw new Error("Linked story blueprint not found. Open the story editor first.");
        const updated = {
          ...bp, storyId: st.id, updatedAt: new Date().toISOString(),
          publishing: { ...bp.publishing, videoTitle: title, description, tags: tags.join(", ") },
        };
        writeBlueprints(list.map((b) => b.id === updated.id ? updated : b));
        if (supabaseConnected) {
          const res = await fetch("/api/studio/sync", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ blueprints: [updated] }),
          });
          const result = await res.json();
          if (!res.ok || !result.ok || !result.configured) throw new Error("Saved on this device, but cloud save failed. Try again.");
        }
        setFeedback({ ok: true, msg: supabaseConnected ? "SEO draft saved to cloud." : "SEO draft saved on this device." });
      } catch (error) {
        setFeedback({ ok: false, msg: error instanceof Error ? error.message : "Unable to save SEO draft. Try again." });
      }
      return;
    }

    setFeedback({ ok:true, msg:"Snapshot saved on this device. YouTube is unchanged." });
  };

  const handleSaveToYouTube = async () => {
    if (!isYtSource) {
      setFeedback({
        ok: false,
        msg: "Connect your YouTube channel and open an uploaded YouTube video to push changes live.",
      });
      return;
    }
    setSavingYt(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/youtube/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: channelOwner,
          videoId: entityId,
          title,
          description,
          tags,
          privacyStatus,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        const snaps = saveSeoSnapshot({
          videoId: rawId,
          title,
          score: seoScore.totalScore,
          grade: seoScore.grade,
          description, tags:[...tags], privacyStatus,
          tagCount: tags.length,
          target: "youtube",
        });
        setSnapshots(snaps);
        setFeedback({ok:true,msg:snaps.length ? data.message || "Updated on YouTube." : "YouTube updated, but the local snapshot could not be saved."});
      } else {
        setFeedback({ ok: false, msg: data?.error || "YouTube update failed." });
      }
    } catch {
      setFeedback({ ok: false, msg: "Network error updating YouTube." });
    } finally {
      setSavingYt(false);
    }
  };

  const addTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    if (!tags.includes(clean)) setTags((p) => [...p, clean]);
    setNewTagInput("");
  };

  if (!loaded) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-48 rounded-xl bg-[var(--bg-card)]" />
        <div className="h-96 rounded-[20px] bg-[var(--bg-card)]" />
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        icon={<Video className="h-6 w-6" />}
        title="Video not found"
        description="Could not load this video from your YouTube channel or Studio Queue."
        action={
          <Link href="/youtube-analysis" className={secondaryBtnClass}>
            <ArrowLeft className="h-4 w-4" />
            Back to YouTube Analysis
          </Link>
        }
      />
    );
  }

  const scoreCls =
    seoScore.totalScore >= 80
      ? "border-[#16A34A]/40 bg-[#16A34A]/10 text-[#16A34A]"
      : seoScore.totalScore >= 60
      ? "border-orange-500/40 bg-orange-500/10 text-orange-600"
      : "border-[#DC2626]/40 bg-[#DC2626]/10 text-[#DC2626]";

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/youtube-analysis" className={secondaryBtnClass + " justify-center sm:justify-start min-h-[44px] px-4 text-xs"}>
          <ArrowLeft className="h-4 w-4" />
          Back to YouTube Analysis
        </Link>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={handleSaveToQueue}
            className={secondaryBtnClass + " justify-center min-h-[44px] px-4 text-xs"}
          >
            <Save className="h-3.5 w-3.5" />
            Save Snapshot
          </button>
          <button
            type="button"
            disabled={savingYt || !isYtSource}
            onClick={handleSaveToYouTube}
            className={primaryBtnClass + " justify-center min-h-[44px] px-4 sm:px-5 text-xs disabled:opacity-50"}
          >
            <Video className="h-4 w-4" />
            {savingYt ? "Updating..." : "Save to YouTube"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.ok
              ? "border-[#16A34A]/40 bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300"
              : "border-[#DC2626]/40 bg-[#DC2626]/10 text-[#DC2626] dark:text-rose-300"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Main 65 / 35 Split */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* LEFT (65%): Everything Written on YouTube */}
        <div className="space-y-4 lg:col-span-8">
          <Card className={`overflow-hidden border ${theme.isShort ? "border-orange-500/35" : "border-[#7C3AED]/35"}`}>
            <div className={`h-1.5 w-full ${theme.isShort ? "bg-[var(--format-short)]" : "bg-[var(--format-long)]"}`} />
            <div className="p-5 flex flex-col sm:flex-row gap-4">
              {thumbnail ? (
                <StudioImage
                  src={thumbnail}
                  alt=""
                  className="h-32 w-full sm:w-56 shrink-0 rounded-2xl object-cover bg-slate-200"
                />
              ) : (
                <div
                  className={`h-32 w-full sm:w-56 shrink-0 rounded-2xl flex items-center justify-center ${
                    theme.isShort ? "bg-orange-500/10 text-orange-600" : "bg-[#7C3AED]/10 text-[#7C3AED]"
                  }`}
                >
                  {theme.isShort ? <Smartphone className="h-8 w-8" /> : <Film className="h-8 w-8" />}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass}`}>
                    {theme.isShort ? <Smartphone className="h-3 w-3" /> : <Film className="h-3 w-3" />}
                    {theme.label}
                  </span>
                  <Badge variant={isYtSource ? "green" : "blue"}>
                    {isYtSource ? "Live on YouTube" : "Studio Queue"}
                  </Badge>
                </div>
                <h1 className="font-heading text-lg font-extrabold text-[var(--text-primary)]">
                  {title || "Untitled Video"}
                </h1>
                {isYtSource && (
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[var(--text-muted)] pt-1">
                    <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {stats.views.toLocaleString()} views</span>
                    <span className="inline-flex items-center gap-1"><ThumbsUp className="h-3.5 w-3.5" /> {stats.likes.toLocaleString()} likes</span>
                    <span className="inline-flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" /> {stats.comments.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            {/* Title */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>YouTube Title ({title.length}/100)</label>
                <button
                  type="button"
                  onClick={() => handleCopy("title", title)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]"
                >
                  {copiedKey === "title" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "title" ? "Copied" : "Copy"}
                </button>
              </div>
              <input
                className={inputClass + " font-heading font-semibold"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>
                  YouTube Description ({description.length}/5000)
                </label>
                <button
                  type="button"
                  onClick={() => handleCopy("desc", description)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]"
                >
                  {copiedKey === "desc" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "desc" ? "Copied" : "Copy"}
                </button>
              </div>
              <textarea
                rows={8}
                className={inputClass + " min-h-[180px] text-xs leading-relaxed"}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Tags */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={labelClass + " mb-0"}>
                  Tags ({tags.length}) · {seoScore.tagCharsUsed}/500 chars
                </label>
                <button
                  type="button"
                  onClick={() => handleCopy("tags", tags.join(", "))}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]"
                >
                  {copiedKey === "tags" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "tags" ? "Copied" : "Copy Tags"}
                </button>
              </div>
              <div className="flex gap-2 mb-2.5">
                <input
                  className={inputClass + " min-h-[38px] py-1.5 text-xs"}
                  placeholder="Add keyword tag & press Enter..."
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={addTag}
                  className={secondaryBtnClass + " min-h-[38px] px-3.5 text-xs shrink-0"}
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => setTags((p) => p.filter((t) => t !== tag))}
                      className="text-[var(--text-muted)] hover:text-[#DC2626]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {isYtSource && (
              <div>
                <label className={labelClass}>Visibility</label>
                <select
                  className={inputClass + " max-w-xs"}
                  value={privacyStatus}
                  onChange={(e) =>
                    setPrivacyStatus(e.target.value as "public" | "unlisted" | "private")
                  }
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
              </div>
            )}
          </Card>

          {/* Snapshot Edit History */}
          {snapshots.length > 0 && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center gap-2 font-heading text-sm font-bold text-[var(--text-primary)]">
                <History className="h-4 w-4 text-[#2563EB]" />
                SEO Edit History
              </div>
              <div className="space-y-2">
          {snapshots.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text-primary)] truncate block">
                        {s.title}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {new Date(s.savedAt).toLocaleString()} · {s.tagCount} tags ·{" "}
                        {s.target === "youtube" ? "Live YouTube" : "Snapshot"}
                      </span>
                    </div>
              {s.tags && s.description !== undefined ? <button type="button" className={secondaryBtnClass}
                onClick={()=>{
                  if (!window.confirm("Restore these fields to the editor? Unsaved edits will be replaced. YouTube will not change.")) return;
                  setTitle(s.title);setDescription(s.description ?? "");setTags(s.tags ?? []);
                  if(s.privacyStatus) setPrivacyStatus(s.privacyStatus);
                  setFeedback({ok:true,msg:"Restored to editor. Review before saving."});
                }}>Restore to editor</button> : <span>Legacy summary only</span>}
                    <Badge variant={s.score >= 80 ? "green" : s.score >= 60 ? "amber" : "red"}>
                      {s.score}/100 ({s.grade})
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT (35% Sticky): Live Score, Checklist & Per-Section AI Suggestions */}
        <div className="space-y-4 lg:col-span-4 lg:sticky lg:top-20">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-mono ${scoreCls}`}>
                <span className="text-xl font-extrabold leading-none">{seoScore.totalScore}</span>
                <span className="text-[10px] font-bold">{seoScore.grade}</span>
              </div>
              <div>
                <div className="flex items-center gap-1.5 font-heading text-sm font-bold text-[var(--text-primary)]">
                  <TrendingUp className="h-4 w-4 text-[#2563EB]" />
                  Live SEO Score
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Updates live as you edit title, description &amp; tags.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={aiLoading}
              onClick={handleGetAiSuggestions}
              className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#3924A5] to-[#2769E8] px-4 text-xs font-bold text-white shadow-lg shadow-[#3924A5]/25 transition hover:brightness-110 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {aiLoading ? "Generating AI Suggestions..." : "Get AI Suggestions"}
            </button>

            <div className="space-y-2 border-t border-[var(--border-card)] pt-3">
              {seoScore.checks.map((chk) => (
                <div
                  key={chk.id}
                  className={`rounded-xl border p-2.5 text-xs ${
                    chk.passed
                      ? "border-[#16A34A]/30 bg-[#16A34A]/6"
                      : "border-orange-500/30 bg-orange-500/6"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                    <span>{chk.label}</span>
                    <span className="font-mono text-[11px]">
                      {chk.points}/{chk.maxPoints}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{chk.tip}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* AI Suggestion Panel with Before->After Preview & Per-Section Apply */}
          {aiSuggestion && projectedScore && (
            <Card className="p-5 space-y-3 border-[#3924A5]/35 bg-[#3924A5]/[0.04]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-sm font-bold text-[#3924A5] dark:text-violet-300 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4" /> AI Upgrade
                </span>
                <span className="rounded-full bg-[#16A34A]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#16A34A]">
                  {seoScore.totalScore} → {projectedScore.totalScore}
                  {projectedScore.totalScore >= seoScore.totalScore
                    ? ` (+${projectedScore.totalScore - seoScore.totalScore})`
                    : ""}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTitle(aiSuggestion.optimizedTitle || title);
                  setDescription(aiSuggestion.optimizedDescription || description);
                  if (aiSuggestion.optimizedTags?.length) setTags(aiSuggestion.optimizedTags);
                  setFeedback({ ok: true, msg: "Applied all AI suggestions!" });
                }}
                className={primaryBtnClass + " w-full min-h-[38px] text-xs"}
              >
                Apply All Suggestions
              </button>

              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--text-primary)]">Title Suggestion</span>
                    <button
                      type="button"
                      onClick={() => setTitle(aiSuggestion.optimizedTitle)}
                      className="text-[11px] font-bold text-[#2563EB] hover:underline"
                    >
                      Apply Title
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {aiSuggestion.optimizedTitle}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--text-primary)]">Description</span>
                    <button
                      type="button"
                      onClick={() => setDescription(aiSuggestion.optimizedDescription)}
                      className="text-[11px] font-bold text-[#2563EB] hover:underline"
                    >
                      Apply Desc
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-3">
                    {aiSuggestion.optimizedDescription}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--text-primary)]">
                      Tags ({aiSuggestion.optimizedTags?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => setTags(aiSuggestion.optimizedTags || [])}
                      className="text-[11px] font-bold text-[#2563EB] hover:underline"
                    >
                      Apply Tags
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                    {(aiSuggestion.optimizedTags || []).join(", ")}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
