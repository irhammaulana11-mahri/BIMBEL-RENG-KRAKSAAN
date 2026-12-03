import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";

export default function ConfirmationModal({
  open,
  onClose,
  onConfirm,
  title = "Konfirmasi",
  message = "Apakah Anda yakin ingin melanjutkan?",
  confirmText = "Ya",
  cancelText = "Batal",
  loading = false,
  variant = "primary",
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !loading) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, loading, onClose]);

  if (!open) return null;

  const variantConfig = {
    primary: {
      button: "bg-brand-500 hover:bg-brand-600 focus-visible:ring-brand-500/30 text-white",
      iconBg: "bg-brand-50",
      iconColor: "text-brand-600",
      icon: AlertTriangle,
    },

    success: {
      button: "bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500/30 text-white",
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      icon: CheckCircle2,
    },

    warning: {
      button: "bg-amber-500 hover:bg-amber-600 focus-visible:ring-amber-500/30 text-white",
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      icon: AlertTriangle,
    },

    danger: {
      button: "bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500/30 text-white",
      iconBg: "bg-rose-50",
      iconColor: "text-rose-600",
      icon: AlertTriangle,
    },
  };

  const current = variantConfig[variant] ?? variantConfig.primary;
  const Icon = current.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200/80 p-6 relative animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Tutup konfirmasi"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <X size={18} />
        </button>
        <div className="flex flex-col items-center text-center">
          <div className={`p-3 rounded-2xl mb-4 ${current.iconBg}`}>
            <Icon className={`w-6 h-6 ${current.iconColor}`}/>
          </div>

          <h3 className="text-xl font-bold text-slate-900">{title}</h3>
          <p className="mt-2 text-sm text-slate-500 leading-relaxed">
            {message}
          </p>
        </div>
        <div className="flex gap-3 mt-8">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 rounded-xl bg-slate-100 py-2.5 font-bold text-sm text-slate-700 hover:bg-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {cancelText}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2.5 font-bold text-sm transition-colors focus:outline-none focus-visible:ring-4 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${current.button}`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
            {loading ? "Memproses..." : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// import React from "react";
// import { AlertTriangle, X } from "lucide-react";


// export default function ConfirmationModal({ 
//   open, 
//   onClose, 
//   onConfirm, 
//   title = "Konfirmasi Aksi", 
//   message = "Apakah Anda yakin ingin melanjutkan aksi ini?", 
//   confirmText = "Ya, Lanjutkan", 
//   cancelText = "Batal",
//   loading = false,
//   variant = "primary" // 'primary' (blue), 'danger' (red), 'warning' (amber)
// }) {
//   if (!open) return null;

//   // Menentukan skema warna tombol berdasarkan varian aksi
//   const variantStyles = {
//     primary: "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500 text-white",
//     success: "bg-green-600 hover:bg-green-700 focus:ring-green-500 text-white",
//     danger: "bg-red-600 hover:bg-red-700 focus:ring-red-500 text-white",
//     warning: "bg-amber-500 hover:bg-amber-600 focus:ring-amber-500 text-white",
//   };

//   const iconStyles = {
//     primary: "bg-blue-50 text-blue-600",
//     success: "bg-green-50 text-green-600",
//     danger: "bg-red-50 text-red-600",
//     warning: "bg-amber-50 text-amber-600",
//   };

//   return (
//     <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 duration-200 animate-in fade-in">
//       <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl relative border border-gray-100 duration-200 animate-in zoom-in-95">
        
//         {/* Tombol X Pojok Kanan Atas */}
//         <button 
//           type="button" 
//           disabled={loading}
//           onClick={onClose} 
//           className="absolute right-5 top-5 text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
//         >
//           <X className="w-4 h-4" />
//         </button>

//         {/* Konten Utama */}
//         <div className="flex flex-col items-center text-center mt-2">
//           {/* Lingkaran Ikon Aksen */}
//           <div className={`p-3.5 rounded-2xl mb-4 shrink-0 ${iconStyles[variant]}`}>
//             <AlertTriangle className="w-6 h-6" />
//           </div>

//           <div className="space-y-2">
//             <h3 className="text-xl font-black text-gray-950 tracking-tight">
//               {title}
//             </h3>
//             <p className="text-sm text-gray-500 font-medium leading-relaxed">
//               {message}
//             </p>
//           </div>
//         </div>

//         {/* Aksi Tombol Pilihan */}
//         <div className="mt-6 flex gap-3 border-t border-gray-50 pt-4">
//           <button
//             type="button"
//             disabled={loading}
//             onClick={onClose}
//             className="w-1/2 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-sm font-bold transition-colors focus:outline-none"
//           >
//             {cancelText}
//           </button>
          
//           <button
//             type="button"
//             disabled={loading}
//             onClick={onConfirm}
//             className={`w-1/2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-xs transition-colors focus:outline-none ${variantStyles[variant]}`}
//           >
//             {loading ? "Memproses..." : confirmText}
//           </button>
//         </div>

//       </div>
//     </div>
//   );
// }