"use client";

import React, { useState } from "react";
import { Users, Plus, Trash2, Shield } from "lucide-react";
import { useStudio, uid } from "@/context/StudioContext";
import {
  Badge,
  Card,
  LocalOnlyBanner,
  Modal,
  PageHeader,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from "@/components/ui/StudioUI";
import { TeamMember, UserRole } from "@/types/studio";

const ROLES: { role: UserRole; desc: string; badge: "purple" | "blue" | "green" | "default" }[] = [
  { role: "OWNER", desc: "Full control over workspace, billing, strategy, and deletion.", badge: "purple" },
  { role: "ADMIN", desc: "Workspace and team management, publishing, and approvals.", badge: "blue" },
  { role: "EDITOR", desc: "Create and edit assigned stories, scenes, Blender & audio.", badge: "green" },
  { role: "VIEWER", desc: "Read-only access across stories, calendar, and analytics.", badge: "default" },
];

export default function TeamPage() {
  const { state, updateState, canManageTeam, activeRole } = useStudio();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "EDITOR" as UserRole,
    specialty: "",
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !canManageTeam) return;
    const member: TeamMember = {
      id: uid("tm"),
      ...form,
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    updateState(
      (prev) => ({ ...prev, team: [...prev.team, member] }),
      { action: `Added team member ${member.name} (${member.role})`, module: "Team Workspace", target: member.name }
    );
    setModalOpen(false);
    setForm({ name: "", email: "", role: "EDITOR", specialty: "" });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team Workspace"
        subtitle="Manage studio collaborators and role-based access (OWNER, ADMIN, EDITOR, VIEWER)."
        actions={
          canManageTeam && (
            <button onClick={() => setModalOpen(true)} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              Add Member
            </button>
          )
        }
      />

      <LocalOnlyBanner
        feature="Permissions & Roles"
        detail="Role switching below lets you preview UI permissions locally. Server-side identity checks and PostgreSQL RLS policies will be enforced when Supabase Auth is connected in Phase 6."
      />

      {/* Local Role Simulator */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-heading text-base font-semibold text-white">
            <Shield className="h-4 w-4 text-[#2769E8]" />
            Active Role Preview (Local UI Test)
          </div>
          <Badge variant="indigo">Current: {activeRole}</Badge>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          {ROLES.map((r) => (
            <button
              key={r.role}
              onClick={() =>
                updateState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, activeRole: r.role },
                }))
              }
              className={`rounded-xl border p-3 text-left transition ${
                activeRole === r.role
                  ? "border-[#2769E8] bg-[#2769E8]/15"
                  : "border-[#A7B8D9]/15 bg-[#080B18]/70 hover:border-[#2769E8]/40"
              }`}
            >
              <Badge variant={r.badge}>{r.role}</Badge>
              <p className="mt-2 text-xs text-[#A7B8D9] leading-relaxed">{r.desc}</p>
            </button>
          ))}
        </div>
      </Card>

      {/* Members List */}
      <Card className="p-5 space-y-3">
        <h2 className="font-heading text-base font-semibold text-white flex items-center gap-2">
          <Users className="h-4 w-4 text-[#2769E8]" />
          Team Members ({state.team.length})
        </h2>
        <div className="space-y-2.5">
          {state.team.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-3 rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-heading text-sm font-semibold text-white">{m.name}</span>
                  <Badge variant={m.role === "OWNER" ? "purple" : "blue"}>{m.role}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-[#A7B8D9]">
                  {m.email} · {m.specialty || "General"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManageTeam && m.role !== "OWNER" && (
                  <>
                    <select
                      className={inputClass + " min-h-[38px] w-32 py-1 text-xs"}
                      value={m.role}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          team: prev.team.map((tm) =>
                            tm.id === m.id ? { ...tm, role: e.target.value as UserRole } : tm
                          ),
                        }))
                      }
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="EDITOR">EDITOR</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                    <button
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          team: prev.team.filter((tm) => tm.id !== m.id),
                        }))
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/25 text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Team Member">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className={labelClass}>Name</label>
            <input
              required
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              required
              className={inputClass}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Role</label>
              <select
                className={inputClass}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              >
                <option value="ADMIN">ADMIN</option>
                <option value="EDITOR">EDITOR</option>
                <option value="VIEWER">VIEWER</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Specialty</label>
              <input
                className={inputClass}
                placeholder="e.g. Blender / Sound Design"
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClass}>
              Add Member
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
