import { useEffect } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export default function Toast({ show, message, type, onClose, duration = 5000 }) {
  // Efek auto-close jika waktu durasi habis
  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [show, duration, onClose]);

  if (!show) return null;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      aria-live={type === "error" ? "assertive" : "polite"}
      className="fixed top-4 right-4 left-4 sm:left-auto sm:top-6 sm:right-6 z-[99999] sm:max-w-sm sm:w-full animate-in fade-in slide-in-from-top-5 duration-300"
    >
      <div className={`p-4 rounded-2xl shadow-xl border flex items-start gap-3 backdrop-blur-md bg-white/95 ${
        type === "success" 
          ? "border-emerald-200 text-emerald-800 shadow-emerald-500/5" 
          : "border-rose-200 text-rose-800 shadow-rose-500/5"
      }`}>
        {/* Render Ikon Sesuai Tipe */}
        {type === "success" ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
        )}
        
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold tracking-tight leading-none">
            {type === "success" ? "Berhasil" : "Terjadi Kesalahan"}
          </p>
          <p className="text-xs opacity-90 mt-1 font-medium leading-relaxed break-words">{message}</p>
        </div>

        {/* Tombol Tutup Manual */}
        <button 
          type="button" 
          onClick={onClose}
          aria-label="Tutup notifikasi"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}