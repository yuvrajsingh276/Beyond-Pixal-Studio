"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Settings as SettingsIcon,
  RotateCcw,
  KeyRound,
  ShieldCheck,
  Database,
  Sparkles,
  PlaySquare,
  RefreshCw,
  PlugZap,
  ExternalLink,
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
import { channelDefaults, defaultsKey, type Defaults } from "@/lib/studioPreferences";
function ChannelDefaults({owner}: {owner: string}) {
  const [prefs, setPrefs] = useState<Defaults>(() => channelDefaults(owner));
  const [name,setName] = useState(()=>{
    try {return String(JSON.parse(localStorage.getItem("bps_yt_channel_labels_v1") || "{}")[owner] || "");}catch{return "";}
  });
  const [note, setNote] = useState("");
  const change = (patch: Partial<Defaults>) => { setPrefs({...prefs,...patch}); setNote(""); };
  return <form className="space-y-3" onSubmit={event => {
    event.preventDefault();
    try { localStorage.setItem(defaultsKey(owner), JSON.stringify(prefs)); const key="bps_yt_channel_labels_v1";
      localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||"{}"),[owner]:name.trim()}));
      window.dispatchEvent(new Event("studio-labels"));
      setNote("Saved for new stories on this device."); }
    catch { setNote("Could not save. Check browser storage."); }
  }}>
    <h3 className="font-semibold">New story defaults · {owner}</h3>
    <label className={labelClass}>Channel display name<input className={inputClass} value={name} onChange={e=>{setName(e.target.value);setNote("");}}/></label>
    <label className={labelClass}>Default Video Format
      <select className={inputClass} value={prefs.format} onChange={e=>change({format:e.target.value === "Short" ? "Short" : "Long-form"})}>
        <option>Short</option><option>Long-form</option>
      </select>
    </label>
    <label className={labelClass}>Default hashtags<input className={inputClass} value={prefs.hashtags} onChange={e=>change({hashtags:e.target.value})}/></label>
    <label className={labelClass}>Default playlist<input className={inputClass} value={prefs.playlist} onChange={e=>change({playlist:e.target.value})}/></label>
    <button type="submit" className={primaryBtnClass}>Save channel defaults</button>
    <p role="status" className="text-sm">{note}</p>
  </form>;
}

export default function SettingsPage() {
  const {
    state,
    updateState,
    canEdit,
    currentUser,
    isAdmin,
    supabaseConnected,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<"general" | "integrations">("general");
  const { adminViewFilter } = useStudio();
  const owner = isAdmin ? adminViewFilter : currentUser;
  const [integrationError, setIntegrationError] = useState("");

  useEffect(()=>{
    const go = () => { if(window.location.hash === "#integrations") setActiveTab("integrations"); };
    queueMicrotask(go);
    window.addEventListener("hashchange",go);
    return ()=>window.removeEventListener("hashchange",go);
  },[]);
  // Live Integrations Status
  const [intLoading, setIntLoading] = useState(false);
  const [supaStatus, setSupaStatus] = useState<{
    configured: boolean;
    connected: boolean;
    geminiConfigured?: boolean;
    message?: string;
  } | null>(null);
  const [ytStatus, setYtStatus] = useState<{
    oauthConfigured?: boolean;
    channels?: Array<{
      owner: string;
      connected: boolean;
      channel: { title: string; handle?: string } | null;
    }>;
  } | null>(null);

  const loadIntegrations = useCallback(async () => {
    setIntLoading(true);
    setIntegrationError("");
    try {
      const [sRes, yRes] = await Promise.all([
        fetch("/api/supabase/status", { cache: "no-store" }),
        fetch("/api/youtube/status", { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        setSupaStatus(await sRes.json());
      }
      if (yRes.ok) {
        const data = await yRes.json();
        setYtStatus({oauthConfigured: Boolean(data.configured), channels: Object.entries(data.channels ?? {}).map(([owner, value]) => {
          const entry = value as { connected: boolean; channel: {title:string;handle?:string}|null };
          return { owner, connected: Boolean(entry.connected), channel: entry.channel };
        })});
      }
      if (!sRes.ok || !yRes.ok) throw new Error();
    } catch {
      setIntegrationError("Could not refresh all connections. Try again.");
    } finally {
      setIntLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "integrations") return;
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void loadIntegrations(); });
    return () => { cancelled = true; };
  }, [activeTab, loadIntegrations]);

  const handleDisconnectYoutube = async (owner: string) => {
    if (!window.confirm("Disconnect YouTube for " + owner + "?")) return;
    try {
      const result = await fetch("/api/youtube/disconnect", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({owner})});
      if (!result.ok) throw new Error();
      await loadIntegrations();
    } catch { setIntegrationError("Could not disconnect YouTube. Please retry."); }
  };

  // Password Change / Reset State
  const [targetUser, setTargetUser] = useState<string>(currentUser);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const effectiveTarget = isAdmin ? targetUser : currentUser;
  const requiresCurrentPassword = !isAdmin || effectiveTarget === currentUser;

  const handlePasswordSubmit = async (action: "change" | "reset") => {
    setPwFeedback(null);
    if (action === "change" && (newPassword.length < 10 || newPassword.length > 256)) {
      setPwFeedback({ ok: false, msg: "New password must be between 10 and 256 characters." });
      return;
    }
    if (action === "change" && requiresCurrentPassword && !currentPassword) {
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
          currentPassword: requiresCurrentPassword ? currentPassword : undefined,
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
        subtitle="Manage your workspace, channels and account."
      />

      {/* Settings Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-bold transition ${
            activeTab === "general"
              ? "bg-[#2563EB] text-white shadow-sm shadow-[#2563EB]/25"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <SettingsIcon className="h-3.5 w-3.5" />
          Preferences
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("integrations")}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-bold transition ${
            activeTab === "integrations"
              ? "bg-[#2563EB] text-white shadow-sm shadow-[#2563EB]/25"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <PlugZap className="h-3.5 w-3.5" />
          Integrations
        </button>
      </div>

      {activeTab === "integrations" ? (
        <div className="space-y-4">
          {integrationError && <p role="alert">{integrationError}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-muted)]">
              Live connection health for Supabase Cloud, YouTube Data API, and Gemini AI.
            </p>
            <button
              type="button"
              disabled={intLoading}
              onClick={loadIntegrations}
              className={secondaryBtnClass + " min-h-[38px] px-4 text-xs"}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${intLoading ? "animate-spin" : ""}`} />
              {intLoading ? "Checking..." : "Refresh Status"}
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {/* 1. Supabase Card */}
            <Card className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-heading text-sm font-bold text-[var(--text-primary)]">
                    <Database className="h-4 w-4 text-[#16A34A]" />
                    Supabase Cloud
                  </div>
                  <Badge variant={supaStatus?.connected ?? supabaseConnected ? "green" : "amber"}>
                    {supaStatus?.connected ?? supabaseConnected ? "Connected" : "Not Connected"}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {supaStatus?.message ||
                    (supabaseConnected
                      ? "Cloud PostgreSQL sync is active for stories, blueprints & users."
                      : "Saved on this device. Cloud storage is not connected.")}
                </p>
              </div>
              <div className="border-t border-[var(--border-card)] pt-3 text-[11px] font-mono text-[var(--text-muted)]">
                Mode: {supaStatus?.connected ?? supabaseConnected ? "Cloud Sync (PostgreSQL)" : "Local Fallback"}
              </div>
            </Card>

            {/* 2. Gemini AI Card */}
            <Card className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-heading text-sm font-bold text-[var(--text-primary)]">
                    <Sparkles className="h-4 w-4 text-[#7C3AED]" />
                    Gemini AI API
                  </div>
                  <Badge variant={supaStatus?.geminiConfigured ? "green" : "amber"}>
                      {supaStatus?.geminiConfigured ? "Configured" : "Not configured"}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {supaStatus?.geminiConfigured
                  ? "Key configured. Availability is checked when you use AI."
                    : "AI writing is not configured. Contact the workspace admin."}
                </p>
              </div>
              <div className="border-t border-[var(--border-card)] pt-3 text-[11px] font-mono text-[var(--text-muted)]">
                Key Status: {supaStatus?.geminiConfigured ? "Configured (Server-side)" : "Missing"}
              </div>
            </Card>

            {/* 3. YouTube Data API Card */}
            <Card className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-heading text-sm font-bold text-[var(--text-primary)]">
                    <PlaySquare className="h-4 w-4 text-[#DC2626]" />
                    YouTube Data API
                  </div>
                  <Badge
                    variant={
                      ytStatus?.channels?.some((c) => c.connected)
                        ? "green"
                        : ytStatus?.oauthConfigured
                        ? "blue"
                        : "amber"
                    }
                  >
                    {ytStatus?.channels?.some((c) => c.connected)
                      ? "Connected"
                      : ytStatus?.oauthConfigured
                      ? "Ready to Connect"
                      : "OAuth Not Set"}
                  </Badge>
                </div>
                <div className="space-y-2">
                  {(ytStatus?.channels ?? []).map((ch) => (
                    <div
                      key={ch.owner}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--text-primary)] truncate">
                          {ch.owner} Channel
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {ch.connected && ch.channel ? ch.channel.title : "Not connected"}
                        </div>
                      </div>
                      {ch.connected ? (
                        <button
                          type="button"
                          onClick={() => handleDisconnectYoutube(ch.owner)}
                          className="shrink-0 rounded-full border border-[#DC2626]/30 bg-[#DC2626]/10 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-[#DC2626]/20"
                        >
                          Disconnect
                        </button>
                      ) : ytStatus?.oauthConfigured ? (
                        <a
                          href={`/api/youtube/auth?owner=${encodeURIComponent(ch.owner)}`}
                          className="shrink-0 rounded-full bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-110"
                        >
                          Connect
                        </a>
                      ) : null}
                    </div>
                  ))}
                  {(!ytStatus?.channels || ytStatus.channels.length === 0) && (
                    <p className="text-xs text-[var(--text-muted)]">
                      {ytStatus?.oauthConfigured
                        ? "Connect your YouTube channel to sync videos & SEO."
                        : "Ask your workspace admin to finish YouTube setup."}
                    </p>
                  )}
                </div>
              </div>
              <div className="border-t border-[var(--border-card)] pt-3 flex items-center justify-between text-[11px]">
                <span className="font-mono text-[var(--text-muted)]">
                  OAuth: {ytStatus?.oauthConfigured ? "Ready" : "Missing Keys"}
                </span>
                <Link
                  href="/youtube-analysis"
                  className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                >
                  Open YT Analysis
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <>
      <Card className="space-y-4 p-5">
        <h2 className="font-heading font-semibold">Workspace · Beyond Pixels Studio</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="owner-display" className={labelClass}>Owner Display Name</label>
              <input id="owner-display"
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
            </div>
      </Card>
      <Card className="space-y-3 p-5">
            {owner === "ALL" || owner === "Yuvraj" ? <p>Choose a channel to edit its defaults.</p> : <ChannelDefaults key={owner} owner={owner} />}
      </Card>
      <Card className="p-5">
        <h2 className="font-heading font-semibold">Overview alerts</h2>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={state.settings.deadlineAlerts} onChange={(event) => { const checked = event.target.checked; updateState((prev) => ({ ...prev, settings: { ...prev.settings, deadlineAlerts: checked } })); }} className="h-5 w-5 accent-blue-600" /> Show deadline alerts</label>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={state.settings.reviewAlerts} onChange={(event) => { const checked = event.target.checked; updateState((prev) => ({ ...prev, settings: { ...prev.settings, reviewAlerts: checked } })); }} className="h-5 w-5 accent-blue-600" /> Show video review alerts</label>
        <p className="text-xs text-[var(--text-muted)]">Preferences are stored on this browser. No background notifications are sent.</p>
      </Card>
      <details className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]">
        <summary className="cursor-pointer p-5 font-semibold">{isAdmin?"Team & account security":"Account security"}</summary>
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
            : `You are signed in as ${currentUser}. You can change your own password. Contact the admin for a reset.`}
        </p>

        {isAdmin && (
          <div>
            <label className={labelClass}>Select User</label>
            <div className="flex flex-wrap gap-2">
              {["Yuvraj", "Shuvashish", "Advit"].map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={effectiveTarget === u}
                  onClick={() => {
                    setTargetUser(u);
                    setCurrentPassword("");
                    setNewPassword("");
                    setPwFeedback(null);
                  }}
                  className={`min-h-11 rounded-full border px-4 text-xs font-bold transition ${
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

        <div className={`grid gap-3 ${requiresCurrentPassword ? "sm:grid-cols-2" : "sm:grid-cols-1"}`}>
          {requiresCurrentPassword && (
            <div>
              <label htmlFor="current-account-password" className={labelClass}>Current Password</label>
              <input
                id="current-account-password"
                type="password"
                autoComplete="current-password"
                className={inputClass}
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
          )}
          <div>
            <label htmlFor="new-account-password" className={labelClass}>
              New Password for {effectiveTarget} (10–256 characters)
            </label>
            <input
              id="new-account-password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={256}
              className={inputClass}
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
        </div>

        {pwFeedback && (
          <div role={pwFeedback.ok ? "status" : "alert"}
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
          {isAdmin && <button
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
                className={secondaryBtnClass+" reset-action"}
          >
            <RotateCcw className="h-4 w-4" />
            Reset to Default
          </button>}
        </div>
      </Card>
      </details>
        </>
      )}
    </div>
  );
}
