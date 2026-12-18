"use client";

import React, { useState } from "react";
import { Compass, Save, Plus, Trash2, Check } from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import {
  Badge,
  Card,
  LocalOnlyBanner,
  PageHeader,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { ChannelStrategy } from "@/types/studio";

export default function StrategyPage() {
  const { state, updateState, canEdit } = useStudio();
  const [draft, setDraft] = useState<ChannelStrategy>(state.strategy);
  const [saved, setSaved] = useState(false);
  const [newGuideline, setNewGuideline] = useState("");
  const [newRule, setNewRule] = useState("");

  const totalShare = draft.pillars.reduce((acc, p) => acc + Number(p.targetShare || 0), 0);

  const handleSave = () => {
    if (!canEdit) return;
    updateState(
      (prev) => ({ ...prev, strategy: draft }),
      { action: "Updated channel strategy & pillars", module: "Channel Strategy", target: draft.channelName }
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Channel Strategy"
        subtitle="Permanent creative identity, content pillar shares, Hinglish voice & production rules."
        actions={
          canEdit && (
            <button onClick={handleSave} className={primaryBtnClass}>
              {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saved ? "Saved" : "Save Strategy"}
            </button>
          )
        }
      />

      <LocalOnlyBanner feature="Channel Strategy" />

      {/* Identity & Audience */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-white font-heading font-semibold">
            <Compass className="h-4 w-4 text-[#2769E8]" />
            Channel Identity
          </div>
          <div>
            <label className={labelClass}>Channel Name</label>
            <input
              className={inputClass}
              value={draft.channelName}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, channelName: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Tagline</label>
            <input
              className={inputClass}
              value={draft.tagline}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Target Audience</label>
            <input
              className={inputClass}
              value={draft.targetAudience}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, targetAudience: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Monthly Long-form Target</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={draft.monthlyLongFormTarget}
                disabled={!canEdit}
                onChange={(e) =>
                  setDraft({ ...draft, monthlyLongFormTarget: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Monthly Shorts Target</label>
              <input
                type="number"
                min={0}
                className={inputClass}
                value={draft.monthlyShortsTarget}
                disabled={!canEdit}
                onChange={(e) =>
                  setDraft({ ...draft, monthlyShortsTarget: Number(e.target.value) })
                }
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="font-heading font-semibold text-white">Voice, Language & Visuals</div>
          <div>
            <label className={labelClass}>Content Language</label>
            <input
              className={inputClass}
              value={draft.language}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, language: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>AI Voice Style</label>
            <input
              className={inputClass}
              value={draft.voiceStyle}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, voiceStyle: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Production Stack</label>
            <input
              className={inputClass}
              value={draft.productionTools}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, productionTools: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Visual Identity</label>
            <textarea
              rows={3}
              className={inputClass + " min-h-[84px]"}
              value={draft.visualIdentity}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, visualIdentity: e.target.value })}
            />
          </div>
        </Card>
      </div>

      {/* Content Pillars */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-heading text-base font-semibold text-white">Content Pillars</h2>
            <p className="text-xs text-[#A7B8D9]">
              Target share distribution across your channel themes.
            </p>
          </div>
          <Badge variant={totalShare === 100 ? "green" : "amber"}>
            Total Share: {totalShare}%
          </Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {draft.pillars.map((pillar, idx) => (
            <div
              key={pillar.name}
              className="rounded-xl border border-[#A7B8D9]/15 bg-[#080B18]/80 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-sm font-semibold text-white">
                  {pillar.name}
                </span>
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: pillar.color }}
                />
              </div>
              <div>
                <label className={labelClass}>Target Share (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canEdit}
                  className={inputClass}
                  value={pillar.targetShare}
                  onChange={(e) => {
                    const next = [...draft.pillars];
                    next[idx] = { ...pillar, targetShare: Number(e.target.value) };
                    setDraft({ ...draft, pillars: next });
                  }}
                />
              </div>
              <p className="text-xs text-[#A7B8D9] leading-relaxed">{pillar.description}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Guidelines & Content Rules */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h2 className="font-heading text-base font-semibold text-white">Production Guidelines</h2>
          <div className="space-y-2">
            {draft.productionGuidelines.map((g, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-2 rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/60 p-3 text-sm text-slate-200"
              >
                <span>{g}</span>
                {canEdit && (
                  <button
                    onClick={() =>
                      setDraft({
                        ...draft,
                        productionGuidelines: draft.productionGuidelines.filter((_, idx) => idx !== i),
                      })
                    }
                    className="text-[#A7B8D9] hover:text-rose-400 shrink-0"
                    aria-label="Remove guideline"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEdit && (
            <div className="flex gap-2 pt-1">
              <input
                className={inputClass}
                placeholder="Add production guideline..."
                value={newGuideline}
                onChange={(e) => setNewGuideline(e.target.value)}
              />
              <button
                onClick={() => {
                  if (!newGuideline.trim()) return;
                  setDraft({
                    ...draft,
                    productionGuidelines: [...draft.productionGuidelines, newGuideline.trim()],
                  });
                  setNewGuideline("");
                }}
                className={secondaryBtnClass}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-heading text-base font-semibold text-white">Content Rules</h2>
          <div className="space-y-2">
            {draft.contentRules.map((r, i) => (
              <div
                key={i}
                className="flex items-start justify-between gap-2 rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/60 p-3 text-sm text-slate-200"
              >
                <span>{r}</span>
                {canEdit && (
                  <button
                    onClick={() =>
                      setDraft({
                        ...draft,
                        contentRules: draft.contentRules.filter((_, idx) => idx !== i),
                      })
                    }
                    className="text-[#A7B8D9] hover:text-rose-400 shrink-0"
                    aria-label="Remove rule"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEdit && (
            <div className="flex gap-2 pt-1">
              <input
                className={inputClass}
                placeholder="Add content rule..."
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
              />
              <button
                onClick={() => {
                  if (!newRule.trim()) return;
                  setDraft({
                    ...draft,
                    contentRules: [...draft.contentRules, newRule.trim()],
                  });
                  setNewRule("");
                }}
                className={secondaryBtnClass}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
