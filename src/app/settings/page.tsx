"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Settings as SettingsIcon,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Database,
  Check,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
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
import { VideoFormat } from "@/types/studio";

export default function SettingsPage() {
  const {
    state,
    updateState,
    exportWorkspaceJson,
    importWorkspaceJson,
    resetToSample,
    clearAllData,
    canEdit,
    currentUser,
    isAdmin,
    supabaseConnected,
  } = useStudio();

  const [saved, setSaved] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Password Change / Reset State
  const [targetUser, setTargetUser] = useState<string>(currentUser);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const effectiveTarget = isAdmin ? targetUser : currentUser;

  const handlePasswordSubmit = async (action: "change" | "reset") => {
    setPwFeedback(null);
    if (action === "change" && newPassword.trim().length < 6) {
      setPwFeedback({ ok: false, msg: "New password must be at least 6 characters." });
      return;
    }
    if (action === "change" && !isAdmin && !currentPassword) {
      setPwFeedback({ ok: false, msg: "Please enter your current password." });
      return;
    }
    setPwLoading(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          targetUser: effectiveTarget,
          currentPassword: isAdmin ? undefined : currentPassword,
          newPassword: action === "change" ? newPassword : newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setPwFeedback({ ok: true, msg: data.message || "Password updated." });
        setCurrentPassword("");
        setNewPassword("");
      } else {
        setPwFeedback({ ok: false, msg: data?.error || "Password update failed." });
      }
    } catch {
      setPwFeedback({ ok: false, msg: "Network error while updating password." });
    } finally {
      setPwLoading(false);
    }
  };

  const handleDownloadBackup = () => {
    const json = exportWorkspaceJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beyond-pixels-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = importWorkspaceJson(String(reader.result ?? ""));
      setImportStatus(res.ok ? "Backup restored successfully." : res.error ?? "Import failed.");
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Account password management, workspace preferences, backup, and Supabase sync status."
      />

      {/* Account Password Change & Reset (Role-Restricted) */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-heading text-base font-semibold text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[#2563EB]" />
            {isAdmin ? "Team Password Manager (Admin)" : `Account Password (${currentUser})`}
          </div>
          <Badge variant={supabaseConnected ? "green" : "amber"}>
            <ShieldCheck className="h-3 w-3" />
            {supabaseConnected ? "Supabase Auth Store" : "Server Session"}
          </Badge>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          {isAdmin
            ? "As Admin (Yuvraj), you can change or reset passwords for Yuvraj, Shuvashish, and Advit."
            : `You are signed in as ${currentUser}. You can only change or reset your own password.`}
        </p>

        {isAdmin && (
          <div>
            <label className={labelClass}>Select User</label>
            <div className="flex flex-wrap gap-2">
              {["Yuvraj", "Shuvashish", "Advit"].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setTargetUser(u);
                    setPwFeedback(null);
                  }}
                  className={`min-h-[38px] rounded-full border px-4 text-xs font-bold transition ${
                    effectiveTarget === u
                      ? "border-[#2563EB] bg-[#2563EB] text-white shadow-sm shadow-[#2563EB]/25"
                      : "border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {u} {u === "Yuvraj" ? "(Admin)" : ""}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={`grid gap-3 ${isAdmin ? "sm:grid-cols-1" : "sm:grid-cols-2"}`}>
          {!isAdmin && (
            <div>
              <label className={labelClass}>Current Password</label>
              <input
                type="password"
                className={inputClass}
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
          )}
          <div>
            <label className={labelClass}>
              New Password for {effectiveTarget} (min 6 characters)
            </label>
            <input
              type="password"
              className={inputClass}
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
        </div>

        {pwFeedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              pwFeedback.ok
                ? "border-[#16A34A]/40 bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300"
                : "border-[#DC2626]/40 bg-[#DC2626]/10 text-[#DC2626] dark:text-rose-300"
            }`}
          >
            {pwFeedback.msg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={pwLoading}
            onClick={() => handlePasswordSubmit("change")}
            className={primaryBtnClass}
          >
            <KeyRound className="h-4 w-4" />
            {pwLoading ? "Saving..." : `Change ${effectiveTarget}'s Password`}
          </button>
          <button
            type="button"
            disabled={pwLoading}
            onClick={() => {
              if (
                window.confirm(
                  `Reset ${effectiveTarget}'s password back to the default password?`
                )
              ) {
                handlePasswordSubmit("reset");
              }
            }}
            className={secondaryBtnClass}
          >
            <RotateCcw className="h-4 w-4" />
            Reset to Default
          </button>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Workspace & Preferences */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 font-heading text-base font-semibold text-[var(--text-primary)]">
            <SettingsIcon className="h-4 w-4 text-[#2563EB]" />
            Workspace & User Preferences
          </div>
          <div>
            <label className={labelClass}>Workspace Name</label>
            <input
              className={inputClass}
              disabled={!canEdit}
              value={state.settings.workspaceName}
              onChange={(e) =>
                updateState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, workspaceName: e.target.value },
                }))
              }
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Owner Display Name</label>
              <input
                className={inputClass}
                disabled={!canEdit}
                value={state.settings.ownerName}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ownerName: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelClass}>Default Video Format</label>
              <select
                className={inputClass}
                disabled={!canEdit}
                value={state.settings.defaultFormat}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      defaultFormat: e.target.value as VideoFormat,
                    },
                  }))
                }
              >
                <option value="Long-form">Long-form</option>
                <option value="Short">Short</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <label className="flex items-center justify-between rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-3 text-sm">
              <span className="text-slate-200">Upcoming deadline alerts</span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[#2769E8]"
                checked={state.settings.deadlineAlerts}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, deadlineAlerts: e.target.checked },
                  }))
                }
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-3 text-sm">
              <span className="text-slate-200">Script & stage review alerts</span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[#2769E8]"
                checked={state.settings.reviewAlerts}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, reviewAlerts: e.target.checked },
                  }))
                }
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => {
                setSaved(true);
                setTimeout(() => setSaved(false), 1800);
              }}
              className={primaryBtnClass}
            >
              {saved ? <Check className="h-4 w-4" /> : null}
              {saved ? "Preferences Saved" : "Save Preferences"}
            </button>
          </div>
        </Card>

        {/* Data Backup & Sample Controls */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 font-heading text-base font-semibold text-white">
            <Database className="h-4 w-4 text-[#2769E8]" />
            Data Backup, Export & Reset
          </div>
          <p className="text-xs text-[#A7B8D9] leading-relaxed">
            Export your entire Beyond Pixels Studio workspace (stories, scenes, research, projects,
            calendar, and settings) as a JSON file, or restore from a previous backup.
          </p>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <button onClick={handleDownloadBackup} className={secondaryBtnClass}>
              <Download className="h-4 w-4" />
              Export JSON Backup
            </button>
            <label className={secondaryBtnClass + " cursor-pointer"}>
              <Upload className="h-4 w-4" />
              Import JSON Backup
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportFile(f);
                }}
              />
            </label>
          </div>

          {importStatus && (
            <div className="rounded-xl border border-[#2769E8]/35 bg-[#2769E8]/10 px-3 py-2 text-xs text-[#7FB0FF]">
              {importStatus}
            </div>
          )}

          <div className="border-t border-[#A7B8D9]/12 pt-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#A7B8D9]">
              Workspace Data Controls
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={resetToSample} className={secondaryBtnClass + " text-xs"}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to BP-001 Sample Data
              </button>
              <button
                onClick={clearAllData}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Workspace Data
              </button>
            </div>
          </div>

          <div className="border-t border-[#A7B8D9]/12 pt-4 flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-white">Channel Identity & Team</div>
              <div className="text-[#A7B8D9]">
                {state.strategy.channelName} · {state.team.length} member(s)
              </div>
            </div>
            <div className="flex gap-2">
              <Link href="/strategy" className={secondaryBtnClass + " min-h-[36px] px-3 text-xs"}>
                Strategy
              </Link>
              <Link href="/team" className={secondaryBtnClass + " min-h-[36px] px-3 text-xs"}>
                Team
              </Link>
            </div>
          </div>
        </Card>
      </div>

      {/* Phase 6 Supabase Readiness */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-heading text-base font-semibold text-white">
            Phase 6: Cloud & Security Integration Status
          </h2>
          <Badge variant="amber">Pending Phase 6</Badge>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          {[
            ["Supabase Auth", "Cookie-based SSR + browser sessions", "Local-only"],
            ["PostgreSQL + RLS", "17 tables with workspace ownership", "LocalStorage"],
            ["Supabase Storage", "Private signed URLs for .blend & audio", "Local metadata"],
            ["YouTube Data API", "Direct upload & Analytics sync", "Manual prep"],
          ].map(([name, desc, status]) => (
            <div key={name} className="rounded-xl border border-[#A7B8D9]/12 bg-[#080B18]/70 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{name}</span>
                <Badge variant="default">{status}</Badge>
              </div>
              <p className="mt-1 text-[#A7B8D9]">{desc}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
