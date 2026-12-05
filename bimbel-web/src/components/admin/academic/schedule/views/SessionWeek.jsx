import { Clock, MapPin, Video, User } from "lucide-react";
import { formatDay, statusInfo } from "@/utils/schedule";

const WEEK = [["Senin", 1], ["Selasa", 2], ["Rabu", 3], ["Kamis", 4], ["Jumat", 5], ["Sabtu", 6], ["Minggu", 0]];

// Warna kartu = jenis kelas; pita kiri = status sesi
const cardStyle = (type, status) => {
  if (status === "CANCELLED") return "bg-gray-50 border-gray-200 opacity-60";
  if (type === "ONLINE") return "bg-purple-50 border-purple-200 hover:border-purple-400";
  if (type === "PRIVATE") return "bg-emerald-50 border-emerald-200 hover:border-emerald-400";
  return "bg-blue-50 border-blue-200 hover:border-blue-400";
};

/** Agenda: satu minggu pada tanggal terpilih. Pola: dikelompokkan per hari. */
export default function SessionWeek({ data = [], dataSource, weekDates, today, total = 0, onSelectSession }) {
  const isSession = dataSource === "session";
  const columns = WEEK.map(([label, day], i) => {
    const date = weekDates[i];
    const items = data
      .filter((item) => (isSession ? String(item.session_date).slice(0, 10) === date : Number(item.day_of_week) === day))
      .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));

    return { label, date, items, isToday: isSession && date === today };
  });

  return (
    <div className="space-y-2">
      {total > data.length && <p className="text-xs font-semibold text-amber-700">Menampilkan {data.length} dari {total}. Persempit dengan pencarian.</p>}
      <div className="overflow-x-auto bg-white border border-slate-200/80 rounded-2xl shadow-xs">
        <div className="min-w-[1120px] grid grid-cols-7 divide-x divide-slate-100">
          {columns.map(({ label, date, items, isToday }) => (
            <div key={label} className={`flex flex-col h-full ${isToday ? "bg-brand-50/20" : "bg-slate-50/30"}`}>
              <div className={`p-3 text-center border-b sticky top-0 z-10 ${isToday ? "bg-brand-50/90 border-brand-200" : "bg-slate-50 border-slate-200"}`}>
                <div className="flex items-center justify-center gap-1.5">
                  <h3 className={`text-xs font-bold uppercase tracking-wider ${isToday ? "text-brand-700" : "text-slate-800"}`}>{label}</h3>
                  {isToday && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-brand-500 text-white">Hari ini</span>}
                </div>
                <p className="text-[10px] font-semibold mt-0.5 text-slate-500">
                  {isSession && `${formatDay(date, { day: "numeric", month: "short" })} · `}{items.length} {isSession ? "sesi" : "pola"}
                </p>
              </div>

              <div className="p-2 space-y-2.5 min-h-[260px] max-h-[560px] overflow-y-auto custom-scrollbar">
                {items.length === 0 && <p className="py-24 text-center text-[11px] font-medium text-slate-400">Kosong</p>}
                {items.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => onSelectSession?.(item)}
                    className={`w-full text-left p-2.5 pl-3.5 rounded-xl border flex flex-col gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-md relative overflow-hidden ${cardStyle(item.class_type, item.status)}`}
                  >
                    <span className={`absolute left-0 top-0 bottom-0 w-1 ${statusInfo(item.status).ribbon}`} />
                    <span className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-slate-700">
                        <Clock size={11} className="text-slate-500 shrink-0" />
                        {item.start_time} - {item.end_time}
                      </span>
                      {item.meeting_no && <span className="text-[9px] font-bold bg-white/75 px-1.5 py-0.5 rounded border border-black/5 shrink-0">M-{item.meeting_no}</span>}
                    </span>
                    <span>
                      <span className="block text-xs font-bold text-slate-900 leading-tight">{item.subject_name}</span>
                      <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5 truncate">{item.class_name}</span>
                    </span>
                    <span className="pt-1.5 border-t border-black/5 space-y-1">
                      <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                        <User size={11} className="shrink-0 text-slate-400" />
                        <span className="truncate">{item.tentor_name}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
                        {item.class_type === "ONLINE" ? <Video size={11} className="shrink-0 text-purple-400" /> : <MapPin size={11} className="shrink-0 text-rose-400" />}
                        <span className="truncate">{item.place_label}</span>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
