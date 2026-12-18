"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, ExternalLink, Trash2, BookOpen } from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  SampleBadge,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { ApprovalStatus, ResearchSource } from "@/types/studio";

export default function ResearchPage() {
  const { state, updateState, canEdit } = useStudio();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ResearchSource | null>(null);
  const [factsText, setFactsText] = useState("");

  const [form, setForm] = useState<Omit<ResearchSource, "id" | "importantFacts">>({
    title: "",
    url: "",
    publisher: "",
    notes: "",
    verificationStatus: "Unverified",
    relatedStoryId: state.stories[0]?.id ?? "",
    referenceDate: "2026-12-18",
    approvalStatus: "Draft",
    credibilityNotes: "",
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return state.research.filter((r) => {
      const matchQ =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.publisher.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "ALL" || r.verificationStatus === statusFilter;
      return matchQ && matchStatus;
    });
  }, [state.research, search, statusFilter]);

  const openNew = () => {
    setEditing(null);
    setForm({
      title: "",
      url: "",
      publisher: "",
      notes: "",
      verificationStatus: "Unverified",
      relatedStoryId: state.stories[0]?.id ?? "",
      referenceDate: "2026-12-18",
      approvalStatus: "Draft",
      credibilityNotes: "",
    });
    setFactsText("");
    setModalOpen(true);
  };

  const openEdit = (r: ResearchSource) => {
    setEditing(r);
    setForm({
      title: r.title,
      url: r.url,
      publisher: r.publisher,
      notes: r.notes,
      verificationStatus: r.verificationStatus,
      relatedStoryId: r.relatedStoryId,
      referenceDate: r.referenceDate,
      approvalStatus: r.approvalStatus,
      credibilityNotes: r.credibilityNotes,
    });
    setFactsText(r.importantFacts.join("\n"));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !canEdit) return;
    const importantFacts = factsText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (editing) {
      updateState(
        (prev) => ({
          ...prev,
          research: prev.research.map((r) =>
            r.id === editing.id ? { ...r, ...form, importantFacts, isSample: false } : r
          ),
        }),
        { action: `Updated research "${form.title}"`, module: "Research Library", target: form.title }
      );
    } else {
      const created: ResearchSource = {
        id: uid("res"),
        ...form,
        importantFacts,
      };
      updateState(
        (prev) => ({ ...prev, research: [created, ...prev.research] }),
        { action: `Added research "${form.title}"`, module: "Research Library", target: form.title }
      );
    }
    setModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (!canEdit) return;
    updateState(
      (prev) => ({ ...prev, research: prev.research.filter((r) => r.id !== id) }),
      { action: "Deleted research source", module: "Research Library", target: id }
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Research Library"
        subtitle="Verified sources, key scientific facts, credibility notes, and story links."
        actions={
          canEdit && (
            <button onClick={openNew} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              Add Source
            </button>
          )
        }
      />

      <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#A7B8D9]/60" />
          <input
            className={inputClass + " pl-9"}
            placeholder="Search sources, publishers, facts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className={inputClass + " sm:w-48"}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Verification</option>
          <option value="Verified">Verified</option>
          <option value="Unverified">Unverified</option>
          <option value="Disputed">Disputed</option>
        </select>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No research sources found"
          description="Add credible references and verify facts before writing your script."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((res) => {
            const story = state.stories.find((s) => s.id === res.relatedStoryId);
            return (
              <Card key={res.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          res.verificationStatus === "Verified"
                            ? "green"
                            : res.verificationStatus === "Disputed"
                            ? "red"
                            : "amber"
                        }
                      >
                        {res.verificationStatus}
                      </Badge>
                      <Badge variant="indigo">{res.approvalStatus}</Badge>
                      {res.isSample && <SampleBadge />}
                    </div>
                    <span className="text-xs text-[#A7B8D9]">{res.referenceDate}</span>
                  </div>

                  <h3 className="font-heading text-base font-semibold text-white">{res.title}</h3>
                  <div className="text-xs text-[#7FB0FF]">
                    {res.publisher} {story ? `· Linked to ${story.code}` : ""}
                  </div>
                  <p className="text-xs text-[#A7B8D9] leading-relaxed">{res.notes}</p>

                  {res.importantFacts.length > 0 && (
                    <ul className="space-y-1 rounded-xl bg-[#080B18]/70 p-3 text-xs text-slate-200 list-disc list-inside">
                      {res.importantFacts.map((fact, idx) => (
                        <li key={idx}>{fact}</li>
                      ))}
                    </ul>
                  )}
                  {res.credibilityNotes && (
                    <p className="text-[11px] text-[#A7B8D9]/80">
                      Credibility: {res.credibilityNotes}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[#A7B8D9]/12 pt-3">
                  {res.url ? (
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#7FB0FF] hover:underline"
                    >
                      Open Source <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-[#A7B8D9]/50">No URL</span>
                  )}
                  <button
                    onClick={() => openEdit(res)}
                    className={secondaryBtnClass + " min-h-[38px] px-3 text-xs"}
                  >
                    Edit
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Research Source" : "Add Research Source"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClass}>Source Title</label>
            <input
              required
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Publisher</label>
              <input
                className={inputClass}
                value={form.publisher}
                onChange={(e) => setForm({ ...form, publisher: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Source URL</label>
              <input
                type="url"
                className={inputClass}
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Verification Status</label>
              <select
                className={inputClass}
                value={form.verificationStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    verificationStatus: e.target.value as ResearchSource["verificationStatus"],
                  })
                }
              >
                <option value="Unverified">Unverified</option>
                <option value="Verified">Verified</option>
                <option value="Disputed">Disputed</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Approval Status</label>
              <select
                className={inputClass}
                value={form.approvalStatus}
                onChange={(e) =>
                  setForm({ ...form, approvalStatus: e.target.value as ApprovalStatus })
                }
              >
                <option value="Draft">Draft</option>
                <option value="In Review">In Review</option>
                <option value="Approved">Approved</option>
                <option value="Needs Revision">Needs Revision</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Related Story</label>
              <select
                className={inputClass}
                value={form.relatedStoryId}
                onChange={(e) => setForm({ ...form, relatedStoryId: e.target.value })}
              >
                <option value="">None</option>
                {state.stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Reference Date</label>
              <input
                type="date"
                className={inputClass}
                value={form.referenceDate}
                onChange={(e) => setForm({ ...form, referenceDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Research Notes</label>
            <textarea
              rows={2}
              className={inputClass + " min-h-[72px]"}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Important Facts (one per line)</label>
            <textarea
              rows={3}
              className={inputClass + " min-h-[84px]"}
              value={factsText}
              onChange={(e) => setFactsText(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Source Credibility Notes</label>
            <input
              className={inputClass}
              value={form.credibilityNotes}
              onChange={(e) => setForm({ ...form, credibilityNotes: e.target.value })}
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing && canEdit ? (
              <button
                type="button"
                onClick={() => handleDelete(editing.id)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-sm text-rose-300"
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
                  Save Source
                </button>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
