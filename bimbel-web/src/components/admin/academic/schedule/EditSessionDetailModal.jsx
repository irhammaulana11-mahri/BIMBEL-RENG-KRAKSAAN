import { useState, useEffect } from "react";
import { FileText, Save } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import Button from "@/components/ui/Button";
import { updateSessionDetails } from "@/services/academic/scheduleService";
import { getApiErrorMessage } from "@/utils/apiError";

export default function EditSessionDetailModal({ open, session, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [formData, setFormData] = useState({
    meeting_url: "",
    room_name: "",
    note: ""
  });

  useEffect(() => {
    if (open && session) {
      setError("");
      setFormData({
        meeting_url: session.meeting_url || "",
        room_name: session.room_name || "",
        note: session.note || ""
      });
    }
  }, [open, session]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      await updateSessionDetails(session.id, formData);
      onSuccess?.("Detail sesi berhasil diperbarui.");
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal memperbarui detail sesi."));
    } finally {
      setLoading(false);
    }
  };

  if (!open || !session) return null;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-md"
      icon={FileText}
      title="Ubah Detail Sesi"
      description="Ruangan, tautan pertemuan, atau catatan sesi ini."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-detail-sesi" loading={loading}><Save size={16} /> Simpan</Button>
        </>
      }
    >
      <form id="form-detail-sesi" onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm font-semibold text-rose-600" role="alert">{error}</p>}
          {session.class_type === "ONLINE" && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Meeting URL</label>
              <input 
                type="url" 
                value={formData.meeting_url}
                onChange={(e) => setFormData({...formData, meeting_url: e.target.value})}
                className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="https://..."
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Ruangan</label>
            <input 
              type="text" 
              value={formData.room_name}
              onChange={(e) => setFormData({...formData, room_name: e.target.value})}
              className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Cth: Ruang 101"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Catatan Tambahan (Opsional)</label>
            <textarea 
              value={formData.note}
              onChange={(e) => setFormData({...formData, note: e.target.value})}
              className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none min-h-[80px]"
              placeholder="Catatan untuk sesi ini..."
            />
          </div>
      </form>
    </ModalShell>
  );
}
