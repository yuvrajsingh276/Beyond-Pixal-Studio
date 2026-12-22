export type NavGroup = "Workspace";

export interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  group: NavGroup;
  description: string;
}

export const NAV_GROUPS: NavGroup[] = ["Workspace"];

export const NAV_ITEMS: NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    shortLabel: "Overview",
    href: "/overview",
    group: "Workspace",
    description: "Channel greeting, KPI summary & production pipeline",
  },
  {
    id: "dashboard",
    label: "Production Calendar",
    shortLabel: "Calendar",
    href: "/",
    group: "Workspace",
    description: "Complete calendar with today & upcoming videos",
  },
  {
    id: "stories",
    label: "New Story",
    shortLabel: "New Story",
    href: "/stories",
    group: "Workspace",
    description: "Write a story & auto-schedule to next open date",
  },
  {
    id: "characters", label: "Character Library", shortLabel: "Characters", href: "/characters", group: "Workspace", description: "Channel characters and references",
  },
  {
    id: "production",
    label: "Production Workspace",
    shortLabel: "Production",
    href: "/production",
    group: "Workspace",
    description: "Story library, production board, team tasks and video review",
  },
  {
    id: "reports",
    label: "Production Reports",
    shortLabel: "Reports",
    href: "/reports",
    group: "Workspace",
    description: "Production analytics, deadline alerts, team workload and activity",
  },
  {
    id: "completed",
    label: "Completed Videos",
    shortLabel: "Complete",
    href: "/completed",
    group: "Workspace",
    description: "Completed & uploaded videos archive",
  },
  {
    id: "youtube-analysis",
    label: "YouTube Analysis",
    shortLabel: "YT Analysis",
    href: "/youtube-analysis",
    group: "Workspace",
    description: "YouTube SEO analyzer, tag optimizer & direct channel sync",
  },
  {
    id: "storage", label: "Storage", shortLabel: "Storage", href: "/storage", group: "Workspace", description: "Image storage and capacity",
  },
  {
    id: "settings",
    label: "Settings",
    shortLabel: "Settings",
    href: "/settings",
    group: "Workspace",
    description: "Account passwords, preferences & Supabase status",
  },
];
