"use client";

import React, { useEffect, useRef, useState } from "react";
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
  reports: BarChart3,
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
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    document.querySelector<HTMLElement>("#mobile-workspace-menu :is(select, a, button)")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);
  const [channelNames, setChannelNames] = useState<{ Shuvashish: string; Advit: string }>({
    Shuvashish: "YouTube 1",
    Advit: "YouTube 2",
  });

  useEffect(() => {
    const reload = () => {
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
    };
    reload(); window.addEventListener("studio-labels",reload);
    return ()=>window.removeEventListener("studio-labels",reload);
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
  const activeChannel = isAdmin && (adminViewFilter==="ALL" || adminViewFilter==="Yuvraj") ? "All channels" : channelNames[selectedChannelOwner];
  const syncLabel = storySyncStatus === "checking" ? "Checking cloud connection…" : storySyncStatus === "saving" ? "Saving calendar stories…" : storySyncStatus === "saved" ? "Calendar stories saved to cloud" : storySyncStatus === "error" ? "Calendar story sync failed. Changes may only be on this device." : "Calendar stories stored locally";
  const syncIndicator = <details className="relative">
    <summary aria-label={"Calendar storage: "+syncLabel} className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]">
      <HardDrive className="size-[18px]" aria-hidden="true"/>
      <span className={`absolute right-2 top-2 size-2 rounded-full ${storySyncStatus==="saved"?"bg-emerald-600":storySyncStatus==="error"?"bg-red-600":storySyncStatus==="local"?"bg-slate-400":"bg-blue-500"}`}/>
    </summary>
    <p className="absolute right-0 top-full z-50 w-48 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 text-xs shadow-lg">{syncLabel}</p>
  </details>;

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

        {/* Channel view Switcher (Above Overview) */}
        <div className="px-3 pt-4 pb-1">
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]/80">
              <Tv className="h-3 w-3 text-[#2563EB]" />
              Channel view
            </div>
            {isAdmin ? (
              <select
                aria-label="Channel view"
                value={adminViewFilter === "Yuvraj" ? "ALL" : adminViewFilter}
                onChange={(e) => setAdminViewFilter(e.target.value as AdminViewFilter)}
                className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] outline-none transition focus:border-[#2563EB]"
              >
                <option value="ALL">All Channels</option>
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
        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          <Link href="/stories" className="gk-btn-primary w-full">+ New Story</Link>
          <Link href="/import-story" className="gk-btn-secondary mt-2 w-full">Import Story</Link>
          {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter(i => i.group === group && !["stories","completed"].includes(i.id));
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
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                          active
                            ? "bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-200"
                            : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="size-[18px] shrink-0" />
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
          <p className="text-xs text-center text-[var(--text-muted)]">{activeRole}</p>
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
            ref={mobileToggleRef}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-workspace-menu"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1E3A8A]">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-heading truncate text-sm font-bold text-[var(--text-primary)]">
                Beyond Pixels
              </div>
              <div className="truncate text-xs font-medium text-[#2563EB] dark:text-[#93C5FD]">
              {activeChannel}
              </div>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {syncIndicator}<AnimatedThemeToggler />
        </div>
      </header>

      {/* Mobile Slide-Down Menu with Click-Away Backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => { setMobileMenuOpen(false); mobileToggleRef.current?.focus(); }}
          />
          <nav id="mobile-workspace-menu" aria-label="Mobile workspace navigation" className="relative z-10 mt-16 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-b border-[var(--border-card)] bg-[var(--bg-card)] px-4 py-4 shadow-2xl">
            <div className="mb-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]/80">
                <Tv className="h-3 w-3 text-[#2563EB]" />
                Channel view
              </div>
              {isAdmin ? (
                <select
                  aria-label="Channel view Mobile"
                  value={adminViewFilter === "Yuvraj" ? "ALL" : adminViewFilter}
                  onChange={(e) => {
                    setAdminViewFilter(e.target.value as AdminViewFilter);
                    setMobileMenuOpen(false);
                    mobileToggleRef.current?.focus();
                  }}
                  className="w-full min-h-11 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <option value="ALL">All Channels</option>
                <option value="Shuvashish">{channelNames.Shuvashish} · Shuvashish</option>
                  <option value="Advit">{channelNames.Advit} · Advit</option>
                </select>
              ) : (
                <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-bold text-[var(--text-primary)]">
                  {channelNames[selectedChannelOwner]} · {selectedChannelOwner}
                </div>
              )}
            </div>
            <Link href="/stories" className="gk-btn-primary mb-3 w-full" onClick={()=>setMobileMenuOpen(false)}>+ New Story</Link>
            <Link href="/import-story" className="gk-btn-secondary mb-3 w-full" onClick={()=>setMobileMenuOpen(false)}>Import Story</Link>
            <div className="grid gap-4 sm:grid-cols-2">
              {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter(i => i.group === group && !["stories","completed"].includes(i.id));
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
                        aria-current={active ? "page" : undefined}
                          onClick={() => { setMobileMenuOpen(false); mobileToggleRef.current?.focus(); }}
                          className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${
                            active
                              ? "bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-200"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Icon className="size-[18px] shrink-0" />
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
          </nav>
        </div>
      )}

      {/* Main Content Wrapper (offset for 240px desktop sidebar) */}
      <div inert={mobileMenuOpen} className="flex min-h-screen flex-col lg:pl-[240px]">
        {/* Desktop Sticky Frosted Top Utility Bar */}
        <header className="hidden lg:sticky lg:top-0 lg:z-20 lg:flex lg:h-16 lg:items-center lg:justify-between border-b border-[var(--border-card)] bg-[var(--bg-page)]/80 px-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)]">
            <span className="font-semibold text-[var(--text-primary)]">{activeChannel}</span><span>·</span><span>{pathname==="/import-story"?"Import Story":activeNav.label}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {user && (
              <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
                {user}
              </span>
            )}
            {syncIndicator}<AnimatedThemeToggler />
          </div>
        </header>

        {/* Main Page Content (top-padded on mobile for fixed header) */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-20 pb-10 sm:px-6 lg:px-8 lg:pt-8">
          <span role="status" className="sr-only">{syncLabel}</span>
          {storySyncStatus==="error" && <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-red-500/40 p-3 text-sm">{syncLabel}
            {storySyncStatus==="error" && <button type="button" onClick={retryStorySync} className="gk-btn-secondary">Retry sync</button>}
            {storySyncStatus === "error" && !supabaseConnected && <Link className="underline" href="/settings">Check connection settings</Link>}
          </div>}
          {children}
        </main>

        <footer className="hidden sm:block mx-auto w-full max-w-6xl px-4 pb-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-card)] pt-4 text-xs text-[var(--text-muted)]">
            <span>Beyond Pixels Studio</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
