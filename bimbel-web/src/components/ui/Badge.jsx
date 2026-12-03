const TONES = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200/80",
  primary: "bg-brand-50 text-brand-700 border-brand-200/80",
  success: "bg-success-50 text-success-700 border-success-200/80",
  warning: "bg-amber-50 text-amber-800 border-amber-200/80",
  danger: "bg-error-50 text-error-700 border-error-200/80",
  info: "bg-blue-light-50 text-blue-light-700 border-blue-light-200/80",
};

/**
 * Badge status standar (selalu memuat teks label).
 */
export default function Badge({ tone = "neutral", className = "", children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
