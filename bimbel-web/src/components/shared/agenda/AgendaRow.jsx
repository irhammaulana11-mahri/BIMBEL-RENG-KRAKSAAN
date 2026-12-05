import { MapPin, Video } from "lucide-react";
import { statusInfo, formatDay } from "@/utils/schedule";
import { sessionPlace } from "@/utils/agenda";

// Dipaksa agar warna status tidak tertimpa warna garis tema gelap
const ACCENT = {
  COMPLETED: "border-l-emerald-500!",
  IN_PROGRESS: "border-l-amber-500!",
  CANCELLED: "border-l-rose-400!",
};

/**
 * Baris sesi ringkas yang sama untuk ketiga portal.
 * line: keterangan di bawah mapel; children: isian tambahan per peran (tanpa tombol);
 * actions: tombol utama; menu: pilihan lain di pojok kanan.
 */
export default function AgendaRow({ session, onOpen, line, actions, menu, showDate = false, children }) {
  const status = statusInfo(session.status);
  const place = sessionPlace(session);
  const PlaceIcon = session.class_type === "ONLINE" ? Video : MapPin;

  return (
    <div className={`relative bg-white border border-gray-200 border-l-4 ${ACCENT[session.status] || "border-l-blue-500!"} rounded-2xl flex flex-col sm:flex-row sm:items-center hover:border-blue-300 hover:shadow-sm transition-all`}>
      <button type="button" onClick={onOpen} className={`flex-1 min-w-0 text-left flex gap-3 p-4 ${menu ? "pr-12 sm:pr-4" : ""}`}>
        <span className="flex flex-col items-center justify-center self-start w-16 shrink-0 bg-blue-50 text-blue-700 rounded-xl py-2">
          {showDate && <span className="text-[10px] font-bold">{formatDay(session.session_date, { weekday: "short", day: "numeric" })}</span>}
          <span className="text-sm font-black font-mono">{session.start_time}</span>
          <span className="text-[11px] font-semibold opacity-70 font-mono">{session.end_time}</span>
        </span>
        <span className="flex-1 min-w-0 block">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-black text-gray-900">{session.subject_name}</span>
            <span className={`${status.badge} border px-2 py-0.5 rounded text-[10px] font-bold`}>{status.label}</span>
          </span>
          <span className="block text-xs font-semibold text-gray-600 mt-0.5">{line}</span>
          {place && <span className="flex items-center gap-1 text-xs text-gray-500 mt-0.5"><PlaceIcon size={12} className="shrink-0" /> {place}</span>}
          {children}
        </span>
      </button>
      {actions && <div className="flex flex-wrap gap-2 px-4 pb-4 sm:py-3 sm:pl-0">{actions}</div>}
      {menu && <div className="absolute right-2 top-2 sm:static sm:pr-3">{menu}</div>}
    </div>
  );
}
