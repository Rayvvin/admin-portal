import React from "react";
import clsx from "clsx";
import { X } from "lucide-react";

export const HqCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  accent?: "emerald" | "saffron" | "sky" | "danger" | "pine";
}> = ({ children, className, accent }) => {
  const bar =
    accent === "emerald"
      ? "border-t-2 border-t-[#2C7865]"
      : accent === "saffron"
      ? "border-t-2 border-t-[#D96B27]"
      : accent === "sky"
      ? "border-t-2 border-t-sky-600"
      : accent === "danger"
      ? "border-t-2 border-t-rose-600"
      : accent === "pine"
      ? "border-t-2 border-t-[#09322C] dark:border-t-[#52D1A6]"
      : "";

  return (
    <div
      className={clsx(
        "rounded-2xl border border-[#DEE6E2] bg-white dark:border-[#1B3732] dark:bg-[#0B201D] shadow-[0_1px_2px_rgba(5,27,24,0.04)]",
        bar,
        className
      )}
    >
      {children}
    </div>
  );
};

export const HqBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const k = String(status || "").toLowerCase();
  const styles: Record<string, string> = {
    open: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    active: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    published: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    paid: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    captured: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    verified: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    admin: "bg-[#09322C] text-[#9EE0C9] border-[#1A4E46]",
    shipped: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    fulfilled: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    chilled: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    frozen: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    processing: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    pending: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    not_fulfilled: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    busy: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    featured: "bg-[#FFF3EB] text-[#D96B27] border-[#F5C7A9] dark:bg-[#D96B27]/15 dark:text-orange-300 dark:border-[#D96B27]/40",
    canceled: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    rejected: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    paused: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
    failed: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  };

  const labels: Record<string, string> = {
    not_fulfilled: "Needs Packing",
    fulfilled: "Packed",
    shipped: "Dispatched",
    captured: "Paid",
    canceled: "Cancelled",
  };

  const text = label || labels[k] || k.replace(/_/g, " ");
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize tracking-wide",
        styles[k] ||
          "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/10 dark:text-slate-300 dark:border-white/15"
      )}
    >
      {text}
    </span>
  );
};

export const HqPageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, actions }) => (
  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {eyebrow && (
        <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#2C7865] dark:text-[#52D1A6]">
          {eyebrow}
        </div>
      )}
      <h1 className="text-2xl font-extrabold tracking-tight text-[#09322C] dark:text-white">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1 text-sm text-[#566B65] dark:text-[#8FA8A0]">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const HqInspectorDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#051B18]/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex h-[100dvh] w-full max-w-xl flex-col border-l border-[#DEE6E2] bg-white shadow-2xl dark:border-[#1B3732] dark:bg-[#0B201D]">
        <div className="flex items-start justify-between border-b border-[#DEE6E2] px-5 py-4 dark:border-[#1B3732] sm:px-6">
          <div className="min-w-0 pr-3">
            <h2 className="truncate text-lg font-bold text-[#09322C] dark:text-white">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-[#566B65] dark:text-[#8FA8A0]">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-[#566B65] hover:bg-slate-100 dark:text-[#8FA8A0] dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
};
