import { useMemo } from "react";
import { Clock, MapPin, Video, User, Calendar } from "lucide-react";
import { DAY_MAP } from "@/components/constants/schedule.constants"; // Pastikan path ini benar
import { TablePagination } from "@/components/ui/table";

const formatShortDate = (dateStr) => {
  if (!dateStr || dateStr === "-") return "";
  const d = new Date(dateStr);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
};

export default function SessionWeek({ data = [], onSelectSession, pagination, onPageChange }) {
  // Standar urutan hari dalam seminggu
  const WEEK_DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
  const todayName = DAY_MAP[new Date().getDay()];

  // 1. Grouping Data berdasarkan Nama Hari
  const groupedData = useMemo(() => {
    const group = {
      Senin: [], Selasa: [], Rabu: [], Kamis: [], Jumat: [], Sabtu: [], Minggu: []
    };

    data.forEach((item) => {
      let dayName = "Senin"; // default fallback

      // Cek jika data memiliki day_of_week angka (0-6 / 1-7)
      if (item.day_of_week !== undefined && item.day_of_week !== null) {
        if (typeof item.day_of_week === "number" || !isNaN(Number(item.day_of_week))) {
           dayName = DAY_MAP[Number(item.day_of_week)] || "Senin";
        } else {
           dayName = item.day_of_week; 
        }
      } 
      // Fallback jika hanya ada session_date (YYYY-MM-DD)
      else if (item.session_date && item.session_date !== "-") {
        const dateObj = new Date(item.session_date);
        if (!isNaN(dateObj)) {
          const dayIndex = dateObj.getDay(); // 0 = Minggu, 1 = Senin, dst
          dayName = DAY_MAP[dayIndex];
        }
      }

      // Standarisasi kapitalisasi (Senin, Selasa, dst)
      const formattedDay = String(dayName).charAt(0).toUpperCase() + String(dayName).slice(1).toLowerCase();

      if (group[formattedDay]) {
        group[formattedDay].push(item);
      }
    });

    // 2. Sorting jadwal di masing-masing hari berdasarkan start_time
    Object.keys(group).forEach((day) => {
      group[day].sort((a, b) => {
        const timeA = a.start_time || "00:00";
        const timeB = b.start_time || "00:00";
        return timeA.localeCompare(timeB);
      });
    });

    return group;
  }, [data]);

  // Fungsi untuk styling kartu berdasarkan tipe kelas (Reguler / Online / Private)
  const getCardStyle = (type, status) => {
    const classType = String(type).toUpperCase();
    
    // Jika Cancelled, buat card jadi agak pudar/abu-abu
    if (status === "CANCELLED") return "bg-gray-50 border-gray-200 opacity-60";

    if (classType === "ONLINE") return "bg-purple-50 border-purple-200 hover:border-purple-400";
    if (classType === "PRIVATE") return "bg-emerald-50 border-emerald-200 hover:border-emerald-400";
    return "bg-blue-50 border-blue-200 hover:border-blue-400"; // REGULER
  };

  const getBadgeStyle = (status) => {
    switch (status) {
      case "ONGOING":
      case "IN_PROGRESS": return "bg-blue-500 text-white";
      case "COMPLETED": return "bg-emerald-500 text-white";
      case "CANCELLED": return "bg-rose-500 text-white";
      case "RESCHEDULED": return "bg-amber-500 text-white";
      default: return "bg-slate-200 text-slate-700"; // SCHEDULED / ACTIVE
    }
  };

  return (
    <div className="overflow-x-auto bg-white border border-slate-200/80 rounded-2xl shadow-xs animate-in fade-in">
      <div className="min-w-[1120px] grid grid-cols-7 divide-x divide-slate-100">
        
        {WEEK_DAYS.map((day) => {
          const isToday = day === todayName;
          return (
          <div key={day} className={`flex flex-col h-full ${isToday ? "bg-brand-50/20" : "bg-slate-50/30"}`}>
            {/* Header Hari */}
            <div className={`p-3 text-center border-b sticky top-0 z-10 ${isToday ? "bg-brand-50/90 border-brand-200" : "bg-slate-50 border-slate-200"}`}>
              <div className="flex items-center justify-center gap-1.5">
                <h3 className={`text-xs font-bold uppercase tracking-wider ${isToday ? "text-brand-700" : "text-slate-800"}`}>{day}</h3>
                {isToday && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-brand-500 text-white">Hari ini</span>
                )}
              </div>
              <p className={`text-[10px] font-semibold mt-0.5 ${isToday ? "text-brand-600" : "text-slate-500"}`}>
                {groupedData[day].length} Sesi
              </p>
            </div>

            {/* List Jadwal per Hari */}
            <div className="p-2 space-y-2.5 min-h-[260px] max-h-[560px] overflow-y-auto custom-scrollbar">
              {groupedData[day].length === 0 ? (
                <div className="h-[220px] flex items-center justify-center">
                  <p className="text-[11px] font-medium text-slate-400 italic">Kosong</p>
                </div>
              ) : (
                groupedData[day].map((session) => {
                  const shortDate = formatShortDate(session.session_date);
                  return (
                  <div
                    key={session.id}
                    onClick={() => onSelectSession && onSelectSession(session)}
                    className={`p-2.5 rounded-xl border flex flex-col gap-1.5 transition-all cursor-pointer shadow-2xs hover:shadow-md relative overflow-hidden group ${getCardStyle(session.class_type, session.status)}`}
                  >
                    {/* Status Ribbon (Indicator Warna di Kiri) */}
                    <div className={`absolute left-0 top-0 bottom-0 w-1 ${getBadgeStyle(session.status)}`}></div>
                    
                    {/* Waktu & Tipe */}
                    <div className="flex items-center justify-between gap-1 ml-1">
                      <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-slate-700">
                        <Clock size={11} className="text-slate-500 shrink-0" />
                        {session.start_time} - {session.end_time}
                      </div>
                      {session.meeting_no && (
                        <span className="text-[9px] font-bold bg-white/75 px-1.5 py-0.5 rounded border border-black/5 shrink-0">
                          M-{session.meeting_no}
                        </span>
                      )}
                    </div>

                    {shortDate && (
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-600 ml-1">
                        <Calendar size={10} className="text-slate-400 shrink-0" />
                        <span>{shortDate}</span>
                      </div>
                    )}

                    {/* Info Mapel & Kelas */}
                    <div className="ml-1">
                      <h4 className="text-xs font-bold text-slate-900 leading-tight">
                        {session.subject_name}
                      </h4>
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mt-0.5 truncate">
                        {session.class_name}
                      </p>
                    </div>

                    {/* Tentor & Ruang */}
                    <div className="ml-1 mt-1 pt-1.5 border-t border-black/5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600 truncate">
                        <User size={11} className="shrink-0 text-slate-400" />
                        <span className="truncate">{session.tentor_name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600 truncate">
                        {session.class_type === "ONLINE" ? (
                          <Video size={11} className="shrink-0 text-purple-400" />
                        ) : (
                          <MapPin size={11} className="shrink-0 text-rose-400" />
                        )}
                        <span className="truncate">{session.place_label}</span>
                      </div>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>
          );
        })}

      </div>
      {/* 🟢 Render komponen pagination */}
      {pagination && (
        <TablePagination pagination={pagination} onPageChange={onPageChange} label="data Jadwal" />
      )}
    </div>
  );
}