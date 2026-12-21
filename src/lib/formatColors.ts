import { VideoFormat } from "@/types/studio";

export interface FormatColorTheme {
  isShort: boolean;
  label: "Short Video" | "Long Video";
  shortLabel: "Short" | "Long";
  hex: string;
  dotClass: string;
  solidCellClass: string;
  activePillClass: string;
  badgeClass: string;
  softCardClass: string;
  softLinkClass: string;
  accentTextClass: string;
  stepBadgeClass: string;
  datePillClass: string;
  inactiveHoverClass: string;
}

export const FORMAT_COLOR_THEMES: Record<VideoFormat, FormatColorTheme> = {
  Short: {
    isShort: true,
    label: "Short Video",
    shortLabel: "Short",
    hex: "#C2410C",
    dotClass: "bg-[var(--format-short)]",
    solidCellClass:
      "border-[var(--format-short)] bg-[var(--format-short)] text-white shadow-md shadow-orange-500/20",
    activePillClass:
      "border-[var(--format-short)] bg-[var(--format-short)] text-white shadow-md shadow-orange-500/25",
    badgeClass:
      "border-orange-500/40 bg-orange-500/12 text-orange-800 dark:text-orange-300",
    softCardClass: "border border-orange-500/35 bg-orange-500/[0.04]",
    softLinkClass:
      "border-orange-500/35 bg-orange-500/10 hover:border-[var(--format-short)]",
    accentTextClass: "text-orange-800 dark:text-orange-300",
    stepBadgeClass: "bg-orange-500/15 text-orange-800 dark:text-orange-300",
    datePillClass: "bg-[var(--format-short)] text-white",
    inactiveHoverClass:
      "text-[var(--text-muted)] hover:text-orange-800 dark:hover:text-orange-300",
  },
  "Long-form": {
    isShort: false,
    label: "Long Video",
    shortLabel: "Long",
    hex: "#7C3AED",
    dotClass: "bg-[var(--format-long)]",
    solidCellClass:
      "border-[var(--format-long)] bg-[var(--format-long)] text-white shadow-md shadow-[#7C3AED]/20",
    activePillClass:
      "border-[var(--format-long)] bg-[var(--format-long)] text-white shadow-md shadow-[#7C3AED]/25",
    badgeClass:
      "border-[#7C3AED]/40 bg-[#7C3AED]/12 text-[#7C3AED] dark:text-violet-300",
    softCardClass: "border border-[#7C3AED]/35 bg-[#7C3AED]/[0.04]",
    softLinkClass:
      "border-[#7C3AED]/35 bg-[#7C3AED]/10 hover:border-[var(--format-long)]",
    accentTextClass: "text-[#7C3AED] dark:text-violet-300",
    stepBadgeClass: "bg-[#7C3AED]/15 text-[#7C3AED] dark:text-violet-300",
    datePillClass: "bg-[var(--format-long)] text-white",
    inactiveHoverClass:
      "text-[var(--text-muted)] hover:text-[#7C3AED] dark:hover:text-violet-300",
  },
};

export function getFormatTheme(format: VideoFormat | string | undefined): FormatColorTheme {
  return format === "Short" ? FORMAT_COLOR_THEMES.Short : FORMAT_COLOR_THEMES["Long-form"];
}
