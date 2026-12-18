"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, Plus, Trash2 } from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  EmptyState,
  LocalOnlyBanner,
  Modal,
  PageHeader,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { AnalyticsRecord, VideoFormat } from "@/types/studio";

export default function AnalyticsPage() {
  const { state, updateState, canEdit } = useStudio();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    publishingId: state.publishing[0]?.id ?? "",
    videoTitle: state.publishing[0]?.youtubeTitle ?? "",
    format: "Long-form" as VideoFormat,
    publishMonth: "2026-12",
    views: 0,
    impressions: 0,
    ctrPercent: 0,
    avgViewDurationSec: 0,
    watchTimeHours: 0,
    subscribersGained: 0,
    notes: "",
  });

  const totals = useMemo(() => {
    const count = state.analytics.length;
    if (count === 0) {
      return { views: 0, impressions: 0, avgCtr: 0, watchHours: 0, subs: 0 };
    }
    const views = state.analytics.reduce((a, r) => a + r.views, 0);
    const impressions = state.analytics.reduce((a, r) => a + r.impressions, 0);
    const avgCtr =
      state.analytics.reduce((a, r) => a + r.ctrPercent, 0) / count;
    const watchHours = state.analytics.reduce((a, r) => a + r.watchTimeHours, 0);
    const subs = state.analytics.reduce((a, r) => a + r.subscribersGained, 0);
    return { views, impressions, avgCtr, watchHours, subs };
  }, [state.analytics]);

  const maxViews = Math.max(1, ...state.analytics.map((a) => a.views));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.videoTitle.trim() || !canEdit) return;
    const created: AnalyticsRecord = {
      id: uid("ana"),
      ...form,
      recordedAt: new Date().toISOString().slice(0, 10),
    };
    updateState(
      (prev) => ({ ...prev, analytics: [created, ...prev.analytics] }),
      { action: `Logged analytics for "${created.videoTitle}"`, module: "Analytics", target: `${created.views} views` }
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        subtitle="Track actual YouTube performance. Zero fabricated stats — manual entry until YouTube Analytics API is connected."
        actions={
          canEdit && (
            <button onClick={() => setModalOpen(true)} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              Log Video Metrics
            </button>
          )
        }
      />

      <LocalOnlyBanner
        feature="Actual Performance Tracking"
        detail="No synthetic or placeholder numbers are shown. Log real YouTube Studio metrics manually here; YouTube Analytics API integration can be added later."
      />

      {/* Summary Totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card className="p-4">
          <div className="text-xs text-[#A7B8D9]">Total Views</div>
          <div className="mt-1 font-heading text-2xl font-bold text-white">
            {totals.views.toLocaleString()}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#A7B8D9]">Impressions</div>
          <div className="mt-1 font-heading text-2xl font-bold text-white">
            {totals.impressions.toLocaleString()}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#A7B8D9]">Avg CTR</div>
          <div className="mt-1 font-heading text-2xl font-bold text-white">
            {totals.avgCtr.toFixed(1)}%
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#A7B8D9]">Watch Time</div>
          <div className="mt-1 font-heading text-2xl font-bold text-white">
            {totals.watchHours.toFixed(1)}h
          </div>
        </Card>
        <Card className="p-4 col-span-2 sm:col-span-1">
          <div className="text-xs text-[#A7B8D9]">Subscribers</div>
          <div className="mt-1 font-heading text-2xl font-bold text-emerald-400">
            +{totals.subs.toLocaleString()}
          </div>
        </Card>
      </div>

      {state.analytics.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="No video analytics logged yet"
          description="Once you publish a video, log its real Views, Impressions, CTR, and Watch Time here to compare performance."
          action={
            canEdit && (
              <button onClick={() => setModalOpen(true)} className={primaryBtnClass}>
                <Plus className="h-4 w-4" /> Log First Video
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Video Comparison Bars */}
          <Card className="p-5 space-y-3">
            <h2 className="font-heading text-base font-semibold text-white">
              Video Views Comparison
            </h2>
            <div className="space-y-3">
              {state.analytics.map((rec) => (
                <div key={rec.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-white truncate pr-2">
                      {rec.videoTitle}
                    </span>
                    <span className="text-[#7FB0FF] shrink-0">
                      {rec.views.toLocaleString()} views · {rec.ctrPercent}% CTR
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#080B18]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#3924A5] to-[#2769E8]"
                      style={{ width: `${(rec.views / maxViews) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Detailed Records */}
          <div className="grid gap-4 md:grid-cols-2">
            {state.analytics.map((rec) => (
              <Card key={rec.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="indigo">{rec.format}</Badge>
                      <span className="text-xs text-[#A7B8D9]">{rec.publishMonth}</span>
                    </div>
                    <h3 className="mt-1.5 font-heading text-base font-semibold text-white">
                      {rec.videoTitle}
                    </h3>
                  </div>
                  {canEdit && (
                    <button
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          analytics: prev.analytics.filter((a) => a.id !== rec.id),
                        }))
                      }
                      className="text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#080B18]/80 p-3 text-xs">
                  <div>
                    <div className="text-[#A7B8D9]">Views</div>
                    <div className="font-semibold text-white">{rec.views.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-[#A7B8D9]">Impressions</div>
                    <div className="font-semibold text-white">
                      {rec.impressions.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#A7B8D9]">CTR</div>
                    <div className="font-semibold text-white">{rec.ctrPercent}%</div>
                  </div>
                  <div>
                    <div className="text-[#A7B8D9]">Avg Duration</div>
                    <div className="font-semibold text-white">
                      {Math.floor(rec.avgViewDurationSec / 60)}m {rec.avgViewDurationSec % 60}s
                    </div>
                  </div>
                  <div>
                    <div className="text-[#A7B8D9]">Watch Time</div>
                    <div className="font-semibold text-white">{rec.watchTimeHours}h</div>
                  </div>
                  <div>
                    <div className="text-[#A7B8D9]">Subs Gained</div>
                    <div className="font-semibold text-emerald-400">+{rec.subscribersGained}</div>
                  </div>
                </div>
                {rec.notes && <p className="text-xs text-[#A7B8D9]">{rec.notes}</p>}
              </Card>
            ))}
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Actual Video Metrics">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClass}>Video Title</label>
            <input
              required
              className={inputClass}
              value={form.videoTitle}
              onChange={(e) => setForm({ ...form, videoTitle: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
              <label className={labelClass}>Publish Month</label>
              <input
                type="month"
                className={inputClass}
                value={form.publishMonth}
                onChange={(e) => setForm({ ...form, publishMonth: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Views</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.views}
                onChange={(e) => setForm({ ...form, views: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Impressions</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.impressions}
                onChange={(e) => setForm({ ...form, impressions: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>CTR (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                className={inputClass}
                value={form.ctrPercent}
                onChange={(e) => setForm({ ...form, ctrPercent: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Avg View Duration (sec)</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.avgViewDurationSec}
                onChange={(e) => setForm({ ...form, avgViewDurationSec: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Watch Time (hours)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                className={inputClass}
                value={form.watchTimeHours}
                onChange={(e) => setForm({ ...form, watchTimeHours: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className={labelClass}>Subscribers Gained</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={form.subscribersGained}
                onChange={(e) => setForm({ ...form, subscribersGained: Number(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Takeaways / Notes</label>
            <input
              className={inputClass}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              Save Metrics
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
