import { useEffect, useState } from "react";
import { X, MapPin, Pencil, Calendar, Layers, ExternalLink, BookOpen, Info } from "lucide-react";
import { getLocationOverview } from "@/services/admin/locationService";
import { getApiErrorMessage } from "@/utils/apiError";
import { mapsLink } from "@/utils/geo";
import { hasPoint } from "@/utils/location";
import { MapView } from "../../../ui/LocationPicker";
import { ScheduleList, StatTiles } from "../../master/shared/OverviewBlocks";

/** Panel detail lokasi; angka, kelas, dan jadwal dari GET /admin/locations/{id}/overview. */
export default function LocationPreview({ location, open, onClose, onEdit }) {
  const [activeTab, setActiveTab] = useState("overview"); // overview | classes | schedules
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setActiveTab("overview");
    setOverview(null);
  }, [location?.id, open]);

  // Bergantung pada objek lokasi agar angka ikut segar setelah lokasi disimpan
  useEffect(() => {
    if (!open || !location?.id) return;
    setError("");
    getLocationOverview(location.id)
      .then((res) => setOverview(res.data.data))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat kelas dan jadwal lokasi.")));
  }, [location, open]);

  if (!open || !location) return null;

  const isActive = location.is_active ?? true;
  const radius = location.radius_meter || 100;
  const point = hasPoint(location);
  const mapsUrl = point
    ? mapsLink(location.latitude, location.longitude)
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location.location_name} ${location.address ?? ""}`)}`;
  const stats = overview?.statistics;
  const classes = overview?.classes || [];
  const schedules = overview?.schedules || [];

  return (
    <>
      <div onClick={onClose} className="fixed inset-0 z-40 bg-black/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200" />

      {/* Judul, ringkasan, dan tab tetap; hanya isi tab yang digulir */}
      <div className="fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[540px] bg-white shadow-2xl flex flex-col border-l border-gray-100 animate-in slide-in-from-right duration-300">

        <div className="p-6 border-b border-gray-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider bg-white px-2.5 py-1 rounded-md">Detail Lokasi</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => onEdit(location)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-700 bg-white hover:bg-amber-50 rounded-xl border border-amber-200">
                <Pencil size={14} /> Ubah
              </button>
              <button type="button" onClick={onClose} aria-label="Tutup detail" className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl"><X size={20} /></button>
            </div>
          </div>

          <div className="flex items-start gap-4 mt-3">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <MapPin size={26} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-black text-gray-950 tracking-tight">{location.location_name}</h2>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${isActive ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                  {isActive ? "Aktif" : "Nonaktif"}
                </span>
              </div>
              <p className="text-xs font-mono font-bold text-blue-600 mt-0.5">{location.code}</p>
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 text-xs font-bold text-blue-700 bg-white hover:bg-blue-50 rounded-lg border border-blue-200">
                <ExternalLink size={13} /> Buka di Google Maps
              </a>
            </div>
          </div>
        </div>

        {stats && (
          <div className="px-6 pt-4 space-y-2 shrink-0">
            <StatTiles items={[
              { label: "Kelas", value: stats.classes, tone: "indigo" },
              { label: "Siswa", value: stats.students, tone: "blue" },
              { label: "Sesi Bulan Ini", value: stats.sessions_month, hint: `total ${stats.sessions_done} dari ${stats.sessions_total} selesai`, tone: "emerald" },
            ]} />
            <p className="text-xs text-gray-500">{stats.tentors} tentor bertugas di lokasi ini</p>
          </div>
        )}
        {error && <p className="px-6 pt-4 text-sm font-semibold text-rose-600 shrink-0">{error}</p>}

        <div className="border-b border-gray-100 px-6 pt-3 flex items-center gap-2 shrink-0 overflow-x-auto scrollbar-none">
          <TabBtn active={activeTab === "overview"} onClick={() => setActiveTab("overview")} icon={<Info size={14} />} label="Ringkasan" />
          <TabBtn active={activeTab === "classes"} onClick={() => setActiveTab("classes")} icon={<Layers size={14} />} label="Kelas" count={classes.length} />
          <TabBtn active={activeTab === "schedules"} onClick={() => setActiveTab("schedules")} icon={<Calendar size={14} />} label="Jadwal" count={schedules.length} />
        </div>

        <div className="p-6 flex-1 overflow-y-auto space-y-5">
          {activeTab === "overview" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="space-y-2">
                <MapView key={`${location.latitude},${location.longitude}`} latitude={location.latitude} longitude={location.longitude} radius={radius} height={190} />
                <p className="text-[11px] text-gray-500">
                  {point ? `Absen GPS tentor aktif, lingkaran = toleransi ${radius} m.` : "Absen GPS tentor belum aktif karena titik belum diatur."}
                </p>
                {stats && stats.gps_checkins > 0 && (
                  <p className={`text-[11px] font-semibold ${stats.outside_area > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                    {stats.outside_area} dari {stats.gps_checkins} absen GPS tercatat di luar radius.
                  </p>
                )}
              </div>

              <div className="space-y-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-100">
                <InfoRow label="Alamat Lengkap" value={location.address} />
                <InfoRow label="Titik Koordinat" value={point ? `${location.latitude}, ${location.longitude}` : "Belum diatur"} isMono />
                <InfoRow label="Patokan / Catatan" value={location.description || "Tidak ada catatan."} />
              </div>
            </div>
          )}

          {/* Kelas REGULER di lokasi ini, atau kelas dengan jadwal di sini */}
          {activeTab === "classes" && (
            <div className="space-y-3 animate-in fade-in duration-200">
              {!overview ? !error && <p className="text-center text-sm text-gray-400 py-8">Memuat kelas...</p>
                : classes.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-gray-200 text-gray-400 text-xs">
                    Belum ada kelas yang memakai lokasi ini. Pilih lokasi saat membuat kelas.
                  </div>
                ) : classes.map((c) => (
                  <div key={c.id} className="p-3.5 bg-slate-50/80 border border-slate-100 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 text-blue-600 rounded-xl"><BookOpen size={16} /></div>
                      <div>
                        <h4 className="font-bold text-gray-950 text-xs">{c.name}</h4>
                        <p className="text-[10px] text-gray-500 mt-0.5">{c.students_count}{c.max_students ? ` / ${c.max_students}` : ""} siswa • {c.is_active ? "Aktif" : "Nonaktif"}</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 bg-purple-50 text-purple-700 text-[10px] font-bold rounded-lg border border-purple-100">{c.class_type}</span>
                  </div>
                ))}
            </div>
          )}

          {activeTab === "schedules" && (
            <div className="space-y-3 animate-in fade-in duration-200">
              {!overview ? !error && <p className="text-center text-sm text-gray-400 py-8">Memuat jadwal...</p>
                : <ScheduleList schedules={schedules} empty="Belum ada jadwal di lokasi ini." />}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function TabBtn({ active, onClick, icon, label, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
        active ? "border-blue-600 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-700"
      }`}
    >
      {icon} <span>{label}</span>
      {count !== undefined && (
        <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${active ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"}`}>{count}</span>
      )}
    </button>
  );
}

function InfoRow({ label, value, isMono = false }) {
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</div>
      <div className={`text-gray-900 font-bold ${isMono ? "font-mono" : ""}`}>{value || "-"}</div>
    </div>
  );
}
