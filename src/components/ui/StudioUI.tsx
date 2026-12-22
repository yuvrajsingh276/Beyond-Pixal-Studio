"use client";

import React from "react";
import { HardDrive, FlaskConical, X } from "lucide-react";

export function Card({
  children,
  id,
  className = "",
}: {
  children: React.ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div
      id={id}
      className={`rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] shadow-[0_2px_6px_rgba(21,38,75,0.04)] transition-colors ${className}`}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "default",
  className = "",
}: {
  children: React.ReactNode;
  variant?: "default" | "blue" | "indigo" | "green" | "amber" | "red" | "purple";
  className?: string;
}) {
  const styles: Record<string, string> = {
    default:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#201E29] dark:text-[var(--text-muted)] dark:border-[#2E2B3A]",
    blue: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#2563EB]/15 dark:text-[#93C5FD] dark:border-[#2563EB]/35",
    indigo:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/35",
    green:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#16A34A]/15 dark:text-emerald-300 dark:border-[#16A34A]/35",
    amber:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35",
    red: "bg-red-50 text-red-700 border-red-200 dark:bg-[#DC2626]/15 dark:text-red-300 dark:border-[#DC2626]/35",
    purple:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SampleBadge() {
  return (
    <Badge variant="amber" className="text-[10px] tracking-wide">
      <FlaskConical className="h-3 w-3" />
      SAMPLE DATA
    </Badge>
  );
}

export function LocalOnlyBanner({
  feature = "Workspace data",
  detail = "Saved locally in your browser (localStorage). Cloud sync, Supabase Auth, and RLS permissions will be connected in Phase 6.",
}: {
  feature?: string;
  detail?: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-[20px] border border-[#2563EB]/25 bg-[var(--bg-card)] px-4 py-3 text-xs text-[var(--text-muted)]">
      <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
      <div className="leading-relaxed">
        <span className="font-semibold text-[var(--text-primary)]">{feature} (Local-Only): </span>
        {detail}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-heading text-[26px] leading-tight font-bold tracking-[-0.035em] text-[var(--text-primary)] sm:text-3xl">
            {title}
          </h1>
          {badge}
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  React.useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[92dvh] w-full overflow-hidden rounded-t-[20px] border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xl backdrop:bg-black/70 sm:inset-y-0 sm:my-auto sm:rounded-[20px] ${maxWidth}`}>
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between border-b border-[var(--border-card)] px-5 py-4">
          <h2 id={titleId} className="font-heading text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            onClick={onClose}
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-5">{children}</div>
      </div>
    </dialog>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB]/12 text-[#2563EB] ring-1 ring-[#2563EB]/25">
        {icon}
      </div>
      <h3 className="font-heading text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export const inputClass =
  "w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)]/85 transition focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20";

export const labelClass =
  "mb-2 block text-[13px] font-semibold text-[var(--text-primary)]";

export const primaryBtnClass = "gk-btn-primary";
export const secondaryBtnClass = "gk-btn-secondary";
export const pdfBtnClass = "gk-btn-pdf";
export const whatsappBtnClass = "gk-btn-whatsapp";
