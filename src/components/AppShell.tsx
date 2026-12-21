"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  CalendarDays,
  FileText,
  BookOpen,
  Clapperboard,
  Box,
  Mic,
  FolderOpen,
  Send,
  BarChart3,
  Users,
  Settings,
  Menu,
  X,
  HardDrive,
  Sparkles,
  CheckCircle2,
  LogOut,
  TrendingUp,
  LayoutGrid,
  Tv,
} from "lucide-react";
import { NAV_GROUPS, NAV_ITEMS } from "@/lib/navigation";
import { AdminViewFilter, useStudio } from "@/context/StudioContext";
import { useAuth } from "@/components/AuthGate";
import { AnimatedThemeToggler } from "@/components/magicui/AnimatedThemeToggler";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  overview: LayoutGrid,
  dashboard: LayoutDashboard,
  strategy: Compass,
  calendar: CalendarDays,
  completed: CheckCircle2,
  stories: FileText,
  research: BookOpen,
  production: Clapperboard,
  blender: Box,
  voiceover: Mic,
  assets: FolderOpen,
  publishing: Send,
  analytics: BarChart3,
  team: Users,
  settings: Settings,
  "youtube-analysis": TrendingUp,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const {
    state,
    activeRole,
    supabaseConnected,
    storySyncStatus,
    retryStorySync,
    isAdmin,
    currentUser,
    adminViewFilter,
    setAdminViewFilter,
  } = useStudio();
  const { logout, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [channelNames, setChannelNames] = useState<{ Shuvashish: string; Advit: string }>({
    Shuvashish: "YouTube 1",
    Advit: "YouTube 2",
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("bps_yt_channel_labels_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{ Shuvashish: string; Advit: string }>;
        queueMicrotask(() => setChannelNames({
          Shuvashish: parsed.Shuvashish?.trim() || "YouTube 1",
          Advit: parsed.Advit?.trim() || "YouTube 2",
        }));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const selectedChannelOwner: "Shuvashish" | "Advit" = isAdmin
    ? adminViewFilter === "Advit"
      ? "Advit"
      : "Shuvashish"
    : currentUser === "Advit"
    ? "Advit"
    : "Shuvashish";

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeNav = NAV_ITEMS.find((item) => isActive(item.href)) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Desktop Fixed 240px Left Sidebar (lg:) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[240px] lg:flex-col border-r border-[var(--border-card)] bg-[var(--bg-card)]">
        {/* Brand Header */}
        <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border-card)] px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] shadow-sm shadow-[#2563EB]/30">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-heading truncate text-sm font-bold text-[var(--text-primary)]">
              {state.strategy.channelName}
            </div>
            <div className="truncate text-[11px] text-[var(--text-muted)]">
              Creative Studio
            </div>
          </div>
        </div>

        {/* Current Channel Switcher (Above Overview) */}
        <div className="px-3 pt-4 pb-1">
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]/80">
              <Tv className="h-3 w-3 text-[#2563EB]" />
              Current Channel
            </div>
            {isAdmin ? (
              <select
                aria-label="Current Channel"
                value={selectedChannelOwner}
                onChange={(e) => setAdminViewFilter(e.target.value as AdminViewFilter)}
                className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] outline-none transition focus:border-[#2563EB]"
              >
                <option value="Shuvashish">{channelNames.Shuvashish} · Shuvashish</option>
                <option value="Advit">{channelNames.Advit} · Advit</option>
              </select>
            ) : (
              <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] truncate">
                {channelNames[selectedChannelOwner]} · {selectedChannelOwner}
              </div>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((i) => i.group === group);
            return (
              <div key={group}>
                <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]/70">
                  {group}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = ICON_MAP[item.id] ?? LayoutDashboard;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                          active
                            ? "bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD] ring-1 ring-[#2563EB]/30"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Status Pill & Sign Out */}
        <div className="border-t border-[var(--border-card)] p-3.5 space-y-2">
          <Link
            href="/settings"
            className="flex items-center justify-between rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition hover:border-[#2563EB]/40 hover:text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-1.5">
              <HardDrive className={`h-3.5 w-3.5 ${supabaseConnected ? "text-[#16A34A]" : "text-[#2563EB]"}`} />
              {supabaseConnected ? "Supabase Connected" : "Local Ready"}
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#2563EB] dark:text-[#93C5FD]">
              {activeRole}
            </span>
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition hover:border-[#DC2626]/40 hover:text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile (< 1024px) Fixed Frosted Top Header */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-card)]/85 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1E3A8A]">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-heading truncate text-sm font-bold text-[var(--text-primary)]">
                Beyond Pixels
              </div>
              <div className="truncate text-[10px] font-medium text-[#2563EB] dark:text-[#93C5FD]">
                {activeNav.label}
              </div>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <AnimatedThemeToggler />
        </div>
      </header>

      {/* Mobile Slide-Down Menu with Click-Away Backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 mt-16 max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-[var(--border-card)] bg-[var(--bg-card)] px-4 py-4 shadow-2xl">
            <div className="mb-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]/80">
                <Tv className="h-3 w-3 text-[#2563EB]" />
                Current Channel
              </div>
              {isAdmin ? (
                <select
                  aria-label="Current Channel Mobile"
                  value={selectedChannelOwner}
                  onChange={(e) => {
                    setAdminViewFilter(e.target.value as AdminViewFilter);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] outline-none"
                >
                  <option value="Shuvashish">{channelNames.Shuvashish} · Shuvashish</option>
                  <option value="Advit">{channelNames.Advit} · Advit</option>
                </select>
              ) : (
                <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)]">
                  {channelNames[selectedChannelOwner]} · {selectedChannelOwner}
                </div>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {NAV_GROUPS.map((group) => {
                const items = NAV_ITEMS.filter((i) => i.group === group);
                return (
                  <div key={group} className="space-y-1">
                    <div className="px-2 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]/75">
                      {group}
                    </div>
                    {items.map((item) => {
                      const Icon = ICON_MAP[item.id] ?? LayoutDashboard;
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${
                            active
                              ? "bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD]"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <div className="mt-4 border-t border-[var(--border-card)] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/10 px-4 text-sm font-semibold text-[#DC2626]"
              >
                <LogOut className="h-4 w-4" />
                Logout ({user})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Wrapper (offset for 240px desktop sidebar) */}
      <div className="flex min-h-screen flex-col lg:pl-[240px]">
        {/* Desktop Sticky Frosted Top Utility Bar */}
        <header className="hidden lg:sticky lg:top-0 lg:z-20 lg:flex lg:h-16 lg:items-center lg:justify-between border-b border-[var(--border-card)] bg-[var(--bg-page)]/80 px-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-primary)]">{activeNav.label}</span>
            <span>·</span>
            <span>{activeNav.description}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {user && (
              <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
                {user}
              </span>
            )}
            <AnimatedThemeToggler />
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DC2626]/30 bg-[#DC2626]/10 px-3.5 text-xs font-semibold text-[#DC2626] transition hover:bg-[#DC2626]/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </header>

        {/* Main Page Content (top-padded on mobile for fixed header) */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-22 pb-10 sm:px-6 lg:px-8 lg:pt-8">
          <div role="status" aria-live="polite" className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <HardDrive className="h-4 w-4" aria-hidden="true" />
            {storySyncStatus === "checking" ? "Checking cloud connection…" : storySyncStatus === "saving" ? "Saving calendar stories…" : storySyncStatus === "saved" ? "Calendar stories saved to cloud" : storySyncStatus === "error" ? "Calendar story sync failed. Changes may only be on this device." : "Calendar stories stored locally"}
            {storySyncStatus === "error" && supabaseConnected && <button type="button" onClick={retryStorySync} className="gk-btn-secondary">Retry sync</button>}
            {storySyncStatus === "error" && !supabaseConnected && <Link className="underline" href="/settings">Check connection settings</Link>}
          </div>
          {children}
        </main>

        {/* Deep Navy Footer Card with Cobalt Radial Glows */}
        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[20px] border border-[#22202B] bg-[#0F172A] dark:bg-[#121118] px-6 py-8 text-slate-200 shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#2563EB]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#1E3A8A]/30 blur-3xl"
            />

            <div className="relative z-10 grid gap-8 md:grid-cols-4">
              <div className="md:col-span-2 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1E3A8A]">
                    <Sparkles className="h-4 w-4 text-white" />
                  </div>
                  <span className="font-heading text-base font-bold text-white">
                    Beyond Pixels Studio
                  </span>
                </div>
                <p className="max-w-sm text-xs leading-relaxed text-slate-300/80">
                  Think Beyond. See in 3D. Private creative operations workspace for planning,
                  researching, writing, producing, and publishing Hinglish 3D content.
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-heading font-semibold uppercase tracking-wider text-slate-400">
                  Navigation
                </div>
                <div className="flex flex-col gap-1.5">
                  <Link href="/" className="hover:text-white">Dashboard</Link>
                  <Link href="/stories" className="hover:text-white">New Story</Link>
                  <Link href="/completed" className="hover:text-white">Complete Video</Link>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-heading font-semibold uppercase tracking-wider text-slate-400">
                  Weekly Target
                </div>
                <div className="flex flex-col gap-1.5 text-slate-300/85">
                  <span>3 Shorts / week</span>
                  <span>1 Long Video / week</span>
                  <span>Auto-slot scheduling</span>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-400">
              <span>© 2026 Beyond Pixels Studio · Local Browser Workspace</span>
              <span>Privacy · Terms · Supabase Phase 6 Ready</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
