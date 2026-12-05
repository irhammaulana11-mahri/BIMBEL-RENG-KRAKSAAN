import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { isCloseKey, nextFocusIndex, visibleItems } from "@/utils/modal";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  const panel = useRef(null);

  // Fokus masuk ke dialog saat dibuka, tertahan di dalamnya, lalu kembali ke pemicunya
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    panel.current?.focus();

    const onTab = (e) => {
      const box = panel.current;
      if (e.key !== "Tab" || !box) return;
      // Fokus sedang di dialog lain (mis. konfirmasi di atasnya): biarkan
      if (!box.contains(document.activeElement) && document.activeElement !== document.body) return;
      const items = visibleItems([...box.querySelectorAll(FOCUSABLE)]);
      const next = nextFocusIndex(items.indexOf(document.activeElement), items.length, e.shiftKey);
      if (next < 0) return;
      e.preventDefault();
      items[next].focus();
    };
    window.addEventListener("keydown", onTab);
    return () => {
      window.removeEventListener("keydown", onTab);
      opener?.focus?.();
    };
  }, [open]);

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
      <div ref={panel} tabIndex={-1} className={`bg-white outline-none rounded-3xl w-full ${maxWidth} shadow-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200`}>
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
