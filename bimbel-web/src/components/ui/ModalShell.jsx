import { useEffect, useId } from "react";
import { X } from "lucide-react";
import { isCloseKey } from "@/utils/modal";

/**
 * Kerangka modal standar Design System (rounded-3xl, header tetap, body scrollable).
 */
export default function ModalShell({
  open,
  title,
  icon: Icon,
  iconClass = "bg-blue-50 text-blue-600",
  description,
  onClose,
  maxWidth = "max-w-lg",
  children,
  footer,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e) => {
      if (isCloseKey(e)) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[9999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className={`bg-white rounded-3xl w-full ${maxWidth} shadow-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200`}>
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {Icon && (
              <div className={`p-2.5 rounded-xl shrink-0 ${iconClass}`}>
                <Icon className="w-5 h-5" />
              </div>
            )}
            <div>
              <h3 id={titleId} className="text-lg font-bold text-slate-900">{title}</h3>
              {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
