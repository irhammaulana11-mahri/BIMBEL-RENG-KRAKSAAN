import { useEffect, useState } from "react";
import { Save, Send, Undo2 } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import ConfirmationModal from "@/components/ui/confirmation/ConfirmationModal";
import ReportCardView from "@/components/report/ReportCardView";
import { getSemesterReportDetail, saveSemesterReport, REPORT_STATUS } from "@/services/academic/progressReportService";
import RecommendationEditor from "./RecommendationEditor";
import { getApiErrorMessage } from "@/utils/apiError";
import { completenessLabels, recommendationForm, recommendationPayload, reportDate, hasRecommendation } from "@/utils/report";

const button = "px-3 sm:px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed";
const snapshot = (form, note) => JSON.stringify([recommendationPayload(form), note.trim()]);

/**
 * Detail rapor semester untuk Admin: lengkapi (draft), pratinjau, simpan, terbit/tarik.
 * onPublish/onUnpublish ditangani halaman (dengan konfirmasi), lalu modal dimuat ulang lewat reloadKey.
 * blocked: konfirmasi halaman sedang terbuka di atas modal, jadi Esc tidak boleh ikut menutupnya.
 */
export default function ReportDetailModal({ target, semester, reloadKey, blocked, onClose, onPublish, onUnpublish, onSaved }) {
  const [report, setReport] = useState(null);
  const [form, setForm] = useState(recommendationForm(null));
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState("");
  const [tab, setTab] = useState("fill");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);

  const params = target && { ...semester, class_id: target.class_id, student_id: target.student_id };

  useEffect(() => {
    if (!target) return;
    let current = true;
    setReport(null);
    setError("");
    setTab("fill");
    setClosing(false);
    getSemesterReportDetail({ ...semester, class_id: target.class_id, student_id: target.student_id })
      .then((res) => {
        if (!current) return;
        const data = res.data.data;
        const nextForm = recommendationForm(data.recommendation);
        setReport(data);
        setForm(nextForm);
        setNote(data.general_note || "");
        setSaved(snapshot(nextForm, data.general_note || ""));
      })
      .catch((err) => current && setError(getApiErrorMessage(err, "Gagal memuat rapor.")));
    return () => { current = false; };
  }, [target, semester, reloadKey]);

  if (!target) return null;

  const isDraft = report?.status !== "PUBLISHED";
  const dirty = !!report && isDraft && snapshot(form, note) !== saved;
  const missing = report && isDraft ? completenessLabels({ ...report, not_recorded: report.attendance.not_recorded, has_data: true }) : [];
  const close = () => (dirty ? setClosing(true) : onClose());

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const recommendation = recommendationPayload(form);
      await saveSemesterReport({ ...params, general_note: note, recommendation: hasRecommendation(recommendation) ? recommendation : null });
      setSaved(snapshot(form, note));
      onSaved();
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal menyimpan rapor."));
    } finally {
      setSaving(false);
    }
  };

  const preview = () => {
    const recommendation = recommendationPayload(form);
    return isDraft ? { ...report, general_note: note.trim() || null, recommendation: hasRecommendation(recommendation) ? recommendation : null } : report;
  };

  return (
    <>
      <ModalShell
        open
        maxWidth="max-w-3xl"
        title={target.student_name}
        description={[target.class_name, report?.period.label, report && REPORT_STATUS[report.status]?.label, report?.published_at && `terbit ${reportDate(report.published_at)}`].filter(Boolean).join(" • ")}
        onClose={blocked || closing || asking ? undefined : close}
        footer={report && (isDraft ? (
          <>
            <p className="mr-auto hidden sm:block text-xs font-semibold text-gray-600">{dirty ? "Belum disimpan" : missing.length ? `${missing.length} hal belum lengkap` : ""}</p>
            <button type="button" onClick={handleSave} disabled={!dirty || saving} className={`${button} bg-slate-800 text-white`}>
              <Save className="w-4 h-4" /> {saving ? "Menyimpan..." : "Simpan"}
            </button>
            <button type="button" onClick={() => onPublish(target, { unsaved: dirty, missing, ongoing: report.ongoing })} disabled={saving} className={`${button} bg-emerald-600 hover:bg-emerald-700 text-white`}>
              <Send className="w-4 h-4" /> Terbitkan Rapor
            </button>
          </>
        ) : (
          <button type="button" onClick={() => onUnpublish({ ...target, report_id: report.report_id })} className={`${button} bg-gray-100 hover:bg-gray-200 text-gray-700`}>
            <Undo2 className="w-4 h-4" /> Tarik ke Draft
          </button>
        ))}
      >
        {error && <p role="alert" className="mb-3 text-sm font-medium text-red-600">{error}</p>}
        {!report && !error && <p className="text-center text-sm text-gray-500 py-10">Memuat rapor...</p>}

        {report && isDraft && (
          <div role="tablist" className="flex bg-gray-100 p-1 rounded-xl mb-4 w-fit">
            {[["fill", `Lengkapi${missing.length ? ` (${missing.length})` : ""}`], ["preview", "Pratinjau untuk orang tua"]].map(([value, text]) => (
              <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${tab === value ? "bg-white text-blue-700 shadow-xs" : "text-gray-600"}`}>{text}</button>
            ))}
          </div>
        )}

        {report && isDraft && (
          // Disembunyikan (bukan dilepas) agar mode sunting tidak hilang saat melihat pratinjau
          <div className={tab === "fill" ? "space-y-5" : "hidden"}>
            {(missing.length > 0 || report.ongoing) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <p className="font-bold">Perlu dicek</p>
                <ul className="list-disc pl-4">
                  {missing.map((item) => <li key={item}>{item}</li>)}
                  {report.ongoing && <li>Semester belum berakhir; saat terbit angka dibekukan sampai hari ini.</li>}
                </ul>
              </div>
            )}
            <RecommendationEditor key={`${target.class_id}-${target.student_id}`} form={form} template={report.template} onChange={setForm} onAskingChange={setAsking} />
            <label className="block space-y-1">
              <span className="block text-sm font-bold text-gray-900">Catatan Bimbel (opsional)</span>
              <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan dari bimbel untuk orang tua..." className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm" />
            </label>
          </div>
        )}

        {report && (!isDraft || tab === "preview") && <ReportCardView report={preview()} />}
      </ModalShell>

      <ConfirmationModal
        open={closing}
        title="Perubahan belum disimpan"
        message="Perubahan pada rapor ini akan hilang. Tutup tanpa menyimpan?"
        variant="warning"
        confirmText="Buang"
        onConfirm={onClose}
        onClose={() => setClosing(false)}
      />
    </>
  );
}
