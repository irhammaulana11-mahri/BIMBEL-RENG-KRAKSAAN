import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-brand-500 hover:bg-brand-600 text-white shadow-xs focus-visible:ring-brand-500/30",
  secondary:
    "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700 focus-visible:ring-slate-400/30",
  ghost:
    "bg-transparent hover:bg-slate-100 text-slate-600 dark:text-slate-300 dark:hover:bg-slate-800 focus-visible:ring-slate-400/30",
  danger:
    "bg-error-600 hover:bg-error-700 text-white shadow-xs focus-visible:ring-error-500/30",
};

const SIZES = {
  sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
  md: "px-4 py-2.5 text-sm rounded-xl gap-2",
  lg: "px-5 py-3 text-sm rounded-xl gap-2",
};

/**
 * Tombol standar Design System (Opsi 1 — Clean Academic Indigo).
 */
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
