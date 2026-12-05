import { useState } from "react";
import { FileText, Pencil } from "lucide-react";
import RecommendationView, { RECOMMENDATION_SECTIONS } from "@/components/report/RecommendationView";
import ConfirmationModal from "@/components/ui/confirmation/ConfirmationModal";
import { applyTemplate, hasRecommendation, recommendationPayload, templateOverwrites } from "@/utils/report";

const field = "w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-indigo-500";
const label = "block text-xs font-bold text-gray-600";
const button = "px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer";

/**
 * Rekomendasi perkembangan pada rapor DRAFT. Tampil sebagai teks sampai "Sunting";
 * template tumbuh kembang hanya mengisi saran belajar, saran di rumah, dan catatan tumbuh kembang.
 */
export default function RecommendationEditor({ form, template, onChange, onAskingChange }) {
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const preview = recommendationPayload(form);

  const ask = (value) => { setAsking(value); onAskingChange?.(value); };
  const fillFromTemplate = () => {
    ask(false);
    onChange(applyTemplate(form, template));
    setEditing(true);
  };

  const input = (key, text, rows) => (
    <label className="block space-y-1">
      <span className={label}>{text}</span>
      <textarea rows={rows} maxLength={2000} value={form[key]} onChange={(e) => onChange({ ...form, [key]: e.target.value })} className={field} />
    </label>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-gray-900">Rekomendasi Perkembangan</h3>
          <p className="text-xs text-gray-500">{template ? "Template mengisi saran sesuai jenjang. Ringkasan, kekuatan, dan area dikembangkan ditulis sendiri." : "Jenjang siswa dan kelas belum diisi, jadi tidak ada template. Tulis manual."}</p>
        </div>
        <div className="flex gap-2">
          {template && (
            <button type="button" onClick={() => (templateOverwrites(form, template) ? ask(true) : fillFromTemplate())} className={`${button} bg-indigo-600 hover:bg-indigo-700 text-white`}>
              <FileText className="w-4 h-4" /> Isi dari template
            </button>
          )}
          <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)} className={`${button} bg-gray-100 hover:bg-gray-200 text-gray-700`}>
            <Pencil className="w-4 h-4" /> {editing ? "Selesai" : "Sunting"}
          </button>
        </div>
      </div>

      {editing ? (
        <div className="space-y-3">
          {input("summary", "Ringkasan", 3)}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {RECOMMENDATION_SECTIONS.map((s) => <div key={s.key}>{input(s.key, `${s.label} (satu butir per baris)`, 4)}</div>)}
          </div>
          {input("developmental_note", "Catatan Tumbuh Kembang", 3)}
        </div>
      ) : hasRecommendation(preview) ? (
        <RecommendationView recommendation={preview} />
      ) : (
        <p className="rounded-xl border border-dashed border-gray-300 p-4 text-center text-sm text-gray-500">Belum ada rekomendasi.</p>
      )}

      <ConfirmationModal
        open={asking}
        title="Timpa isian dengan template?"
        message="Saran belajar, saran di rumah, dan catatan tumbuh kembang yang sudah ditulis akan diganti."
        variant="warning"
        onConfirm={fillFromTemplate}
        onClose={() => ask(false)}
      />
    </div>
  );
}
