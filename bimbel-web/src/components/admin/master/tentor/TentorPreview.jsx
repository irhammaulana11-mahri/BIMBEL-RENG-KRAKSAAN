import { useState, useEffect } from "react";
import {
  X, User, Phone, Mail, MapPin, GraduationCap, Calendar, CalendarDays, CheckCircle2,
  Pencil, PlusCircle, Clock, Layers, Cake, MessageCircle,
} from "lucide-react";
import { getAvatarColor } from "../../../utils/avatarColor";
import { getTentorOverview } from "@/services/admin/tentorService";
import { formatSessionDate } from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatDateId } from "@/utils/format";
import { whatsappLink } from "@/utils/studentDetail";
import { ScheduleList, StatTiles } from "../shared/OverviewBlocks";

const GENDER = { L: "Laki-laki", P: "Perempuan" };

/** Panel detail tentor; angka dan jadwal dari GET /admin/tentors/{id}/overview. */
export default function TentorPreview({ tentor, open, onClose, onEdit, onPlotSubject }) {
  const [activeTab, setActiveTab] = useState("schedule"); // schedule | assignment | profile
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setActiveTab("schedule");
    setOverview(null);
  }, [tentor?.id, open]);

  // Bergantung pada objek tentor agar angka ikut segar setelah profil atau mapel disimpan
  useEffect(() => {
    if (!open || !tentor?.id) return;
    setError("");
    getTentorOverview(tentor.id)
      .then((res) => setOverview(res.data.data))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat jadwal dan statistik tentor.")));
  }, [tentor, open]);

  if (!open || !tentor) return null;

  const name = tentor.user?.name || tentor.name || "";
  const phone = tentor.user?.phone || tentor.phone;
  const isActive = tentor.user?.is_active ?? tentor.is_active ?? true;
  const stats = overview?.statistics;

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} className="fixed inset-0 z-40 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200" />

      {/* Drawer Container: judul, ringkasan, dan tab tetap; hanya isi tab yang digulir */}
      <div className="fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[540px] bg-white shadow-2xl flex flex-col border-l border-gray-100 animate-in slide-in-from-right duration-300">

        <div className="p-6 border-b border-gray-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider bg-white px-2.5 py-1 rounded-md">Detail Tentor</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => onEdit(tentor)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-700 bg-white hover:bg-amber-50 rounded-xl border border-amber-200">
                <Pencil size={14} /> Ubah
              </button>
              <button type="button" onClick={onClose} aria-label="Tutup detail" className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl"><X size={20} /></button>
            </div>
          </div>

          <div className="flex items-start gap-4 mt-3">
            <div className={`w-14 h-14 rounded-2xl font-black text-xl flex items-center justify-center shadow-xs shrink-0 border ${getAvatarColor(name)}`}>
              {name ? name.substring(0, 2).toUpperCase() : "TT"}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black text-gray-950 tracking-tight">{name}</h2>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${isActive ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                  {isActive ? "Aktif Mengajar" : "Nonaktif"}
                </span>
              </div>
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                <span className="text-blue-600 font-bold">{tentor.specialization || "-"}</span>
                {" · "}bergabung {formatDateId(tentor.joining_date) || "-"}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="text-sm font-mono font-bold text-gray-800">{phone || "No. HP belum diisi"}</span>
                {whatsappLink(phone) && (
                  <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg">
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {stats && (
          <div className="px-6 pt-4 space-y-2 shrink-0">
            <StatTiles items={[
              { label: "Sesi Bulan Ini", value: stats.sessions_month, hint: `total ${stats.sessions_done} dari ${stats.sessions_total} selesai`, tone: "emerald" },
              { label: "Jam Mengajar", value: stats.teaching_hours, hint: `total · ${stats.attended} kali hadir`, tone: "amber" },
              { label: "Perlu Dicek", value: stats.late_count + stats.outside_area, hint: `${stats.late_count} terlambat · ${stats.outside_area} di luar lokasi`, tone: "rose" },
            ]} />
            <p className="text-xs text-gray-500">{stats.classes} kelas · {stats.students} siswa diajar · {stats.subjects} mapel dikuasai</p>
          </div>
        )}
        {error && <p className="px-6 pt-4 text-sm font-semibold text-rose-600 shrink-0">{error}</p>}

        {/* Tab Navigation */}
        <div className="border-b border-gray-100 px-6 pt-3 flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-none bg-white">
          <TabButton active={activeTab === "schedule"} onClick={() => setActiveTab("schedule")} icon={<Calendar size={15}/>} label="Jadwal" count={overview?.schedules.length ?? 0} />
          <TabButton active={activeTab === "assignment"} onClick={() => setActiveTab("assignment")} icon={<Layers size={15}/>} label="Mapel" count={tentor.subjects?.length || 0} />
          <TabButton active={activeTab === "profile"} onClick={() => setActiveTab("profile")} icon={<User size={15}/>} label="Profil" />
        </div>

        {/* Content Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-5">

          {/* Sesi terdekat dulu, lalu pola jadwal mingguan */}
          {activeTab === "schedule" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {!overview ? !error && <p className="text-center text-sm text-gray-400 py-10">Memuat jadwal...</p> : (
                <>
                  {overview.upcoming.length > 0 && (
                    <>
                      <h3 className="text-xs font-black text-gray-400 uppercase tracking-wider">Sesi Mendatang</h3>
                      <div className="space-y-1.5">
                        {overview.upcoming.map((u, i) => (
                          <div key={i} className="text-xs bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                            <p className="font-bold text-gray-800 flex items-center gap-1.5"><Clock size={12} className="text-blue-500 shrink-0" /> {formatSessionDate(u.session_date?.slice(0, 10))} · {u.start_time}-{u.end_time}</p>
                            <p className="text-gray-500 mt-0.5 pl-[18px]">{u.subject_name} · {u.class_name}</p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-wider pt-2">Jadwal Mingguan ({overview.schedules.length})</h3>
                  <ScheduleList schedules={overview.schedules} showTentor={false} empty="Belum ada jadwal mengajar. Jadwal dibuat lewat menu Jadwal." />
                </>
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="space-y-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-100 animate-in fade-in duration-200">
              <InfoRow icon={<Mail size={16} />} label="Email Login" value={tentor.user?.email || tentor.email} />
              <InfoRow icon={<Phone size={16} />} label="No. WhatsApp / Telepon" value={phone} isMono />
              <InfoRow icon={<User size={16} />} label="NIK" value={tentor.nik} isMono />
              <InfoRow icon={<Cake size={16} />} label="Jenis Kelamin / Tgl Lahir" value={`${GENDER[tentor.gender] || "-"} · ${formatDateId(tentor.birth_date) || "-"}`} />
              <InfoRow icon={<GraduationCap size={16} />} label="Pendidikan Terakhir" value={tentor.education} />
              <InfoRow icon={<CalendarDays size={16} />} label="Tanggal Bergabung" value={formatDateId(tentor.joining_date)} />
              <InfoRow icon={<MapPin size={16} />} label="Alamat Domisili" value={tentor.address} />
            </div>
          )}

          {/* Mapel yang dikuasai */}
          {activeTab === "assignment" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-wider">Mata Pelajaran Dikuasai</h3>
                <button
                  type="button"
                  onClick={() => onPlotSubject(tentor)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <PlusCircle size={14} /> Atur Mapel
                </button>
              </div>

              {tentor.subjects && tentor.subjects.length > 0 ? (
                <div className="space-y-2">
                  {tentor.subjects.map((sub, i) => (
                    <div key={i} className="p-3.5 bg-slate-50/80 border border-slate-100 rounded-2xl flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                          <CheckCircle2 size={16} />
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-950 text-xs">{sub.name}</h4>
                          <p className="text-[10px] font-mono text-gray-400 mt-0.5">{sub.code || "-"}</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 bg-purple-50 text-purple-700 text-[10px] font-bold rounded-lg border border-purple-100">
                        {sub.education_level_name || sub.education_level?.display_name || "-"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-gray-200 text-gray-400 text-xs">
                  Belum ada mata pelajaran. Klik tombol di atas untuk menambah.
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </>
  );
}

function TabButton({ active, onClick, icon, label, count }) {
  return (
    <button 
      type="button" 
      onClick={onClick} 
      className={`inline-flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
        active ? "border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-700"
      }`}
    >
      {icon} <span>{label}</span>
      {count !== undefined && (
        <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${active ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"}`}>
          {count}
        </span>
      )}
    </button>
  );
}

function InfoRow({ icon, label, value, isMono = false }) {
  return (
    <div className="flex gap-3 items-start text-sm">
      <div className="text-blue-600 bg-white p-1.5 rounded-lg border border-gray-100 shrink-0 mt-0.5">{icon}</div>
      <div className="space-y-0.5 overflow-hidden">
        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{label}</div>
        <div className={`text-gray-900 font-bold text-xs break-words ${isMono ? 'font-mono' : ''}`}>{value || '-'}</div>
      </div>
    </div>
  );
}