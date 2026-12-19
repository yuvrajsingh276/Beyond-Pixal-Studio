"use client";

import React, { useState } from "react";
import {
  Settings as SettingsIcon,
  RotateCcw,
  Check,
  KeyRound,
  ShieldCheck,
} from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import {
  Badge,
  Card,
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
    canEdit,
    currentUser,
    isAdmin,
    supabaseConnected,
  } = useStudio();

  const [saved, setSaved] = useState(false);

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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Account password management and workspace preferences."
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

      <div className="grid gap-5">
        {/* Workspace & Preferences */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 font-heading text-base font-semibold text-[var(--text-primary)]">
            <SettingsIcon className="h-4 w-4 text-[#2563EB]" />
            Workspace & User Preferences
          </div>
          <div>
            <label className={labelClass}>Workspace Name (Fixed)</label>
            <input
              className={inputClass + " opacity-75 cursor-not-allowed"}
              readOnly
              disabled
              value="Beyond Pixels Studio"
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

          <div className="flex justify-end pt-2">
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
      </div>
    </div>
  );
}
