import { Pencil } from "lucide-react";
import { todayDate } from "@/utils/format";
import { formatDay } from "@/utils/schedule";
import DateField from "@/components/ui/DateField";
import { fromIsoDate } from "@/utils/date";

export default function StepSessions({ formData, setFormData }) {
  
  // Handler jika admin ingin mengganti manual tanggal spesifik (misal jika tanggal merah)
  const handleEditDate = (id, newDate) => {
    const updated = formData.generated_sessions.map((s) => 
      s.id === id ? { ...s, session_date: newDate } : s
    );
    setFormData({ ...formData, generated_sessions: updated });
  };

  return (
    <div className="space-y-4 animate-in slide-in-from-right-4">
      <div className="flex items-center justify-between p-4 bg-emerald-50 border border-emerald-100 rounded-2xl">
        <div>
          <h4 className="text-sm font-black text-emerald-900">Tinjau Sesi</h4>
          <p className="text-xs text-emerald-700 mt-0.5 font-medium">{formData.generated_sessions.length} sesi dibuat dari pola hari. Ubah tanggal tertentu bila perlu, misalnya hari libur.</p>
        </div>
      </div>

      {formData.generated_sessions.length > 0 && (
        <div className="overflow-x-auto bg-white border border-gray-200 rounded-xl max-h-96 overflow-y-auto shadow-sm">
          <table className="ui-table w-full text-left text-xs">
            <thead className="bg-slate-50 sticky top-0 border-b border-gray-200 shadow-sm z-10">
              <tr>
                <th className="p-3 font-bold text-gray-500 uppercase w-20">Pertemuan</th>
                <th className="p-3 font-bold text-gray-500 uppercase">Tanggal</th>
                <th className="p-3 font-bold text-gray-500 uppercase">Waktu</th>
                <th className="p-3 font-bold text-gray-500 uppercase">Mapel</th>
                <th className="p-3 font-bold text-gray-500 uppercase">Tentor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {formData.generated_sessions.map((ses) => (
                <tr key={ses.id} className="hover:bg-slate-50">
                  <td className="p-3 font-black text-blue-600 text-center bg-blue-50/30">M-{ses.meeting_no}</td>
                  <td className="p-3">
                    {/* Admin Bisa Mengubah Tanggal Secara Live */}
                    <div className="flex items-center gap-2">
                      <div className="w-36 shrink-0">
                      <DateField
                        minDate={fromIsoDate(todayDate())}
                        value={ses.session_date}
                        onChange={(v) => handleEditDate(ses.id, v)}
                        className="border border-gray-200 rounded-lg px-2 py-1 text-xs font-mono font-bold bg-white focus:border-blue-500"
                      />
                      </div>
                      <Pencil size={12} className="text-gray-400" />
                      <span className="text-xs font-bold text-gray-700">{formatDay(ses.session_date, { weekday: "long" })}</span>
                    </div>
                  </td>
                  <td className="p-3 font-mono font-bold text-gray-600">{ses.start_time} - {ses.end_time}</td>
                  <td className="p-3 font-bold text-gray-900">{ses.subject_name}</td>
                  <td className="p-3 font-semibold text-gray-700">{ses.tentor_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}