import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save, UserPlus } from "lucide-react";
import Toast from "../../../components/ui/Toast";
import Button from "../../../components/ui/Button";
import PageHeader from "../../../components/ui/PageHeader";
import { useToast } from "../../../hooks/useToast";
import { createTentor } from "../../../services/admin/tentorService";
import SubjectPickerModal from "../../../components/admin/master/tentor/SubjectPickerModal";
import TentorForm from "../../../components/admin/master/tentor/TentorForm";
import { EMPTY_TENTOR, buildTentorPayload } from "@/utils/tentor";
import { getApiErrorMessage, toFieldErrors } from "@/utils/apiError";

export default function TentorCreatePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [formData, setFormData] = useState(EMPTY_TENTOR);
  const [errors, setErrors] = useState({});
  const { toast, showSuccess, showError, hideToast } = useToast();

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleToggleSubject = (subject) => {
    setFormData((prev) => {
      const exists = prev.selectedSubjects.some((s) => s.id === subject.id);
      return {
        ...prev,
        selectedSubjects: exists
          ? prev.selectedSubjects.filter((s) => s.id !== subject.id)
          : [...prev.selectedSubjects, subject],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setErrors({});
      await createTentor(buildTentorPayload(formData));
      setSaved(true); // tombol tetap nonaktif sampai pindah halaman agar tidak tersimpan dua kali
      showSuccess("Tentor baru berhasil didaftarkan.");
      setTimeout(() => navigate("/admin/tentors"), 1500);
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      const first = Object.keys(fieldErrors)[0];
      if (first) document.getElementById(`tentor-${first}`)?.focus();
      showError(getApiErrorMessage(err, "Gagal mendaftarkan tentor."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-card space-y-6">
      <Toast {...toast} onClose={hideToast} />

      <PageHeader
        icon={UserPlus}
        title="Tambah Tentor Baru"
        description="Lengkapi biodata, kualifikasi, lalu akun login tentor. Tanda * wajib diisi."
        actions={
          <Button variant="secondary" onClick={() => navigate(-1)} className="self-start md:self-auto shrink-0">
            <ArrowLeft size={16} /> Kembali
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <TentorForm
          formData={formData}
          errors={errors}
          onChange={handleChange}
          onRemoveSubject={handleToggleSubject}
          onOpenSubjectModal={() => setOpenModal(true)}
        />

        {/* Menempel di bawah layar agar tombol simpan selalu terjangkau */}
        <div className="sticky bottom-0 z-10 flex justify-end gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-md">
          <Button variant="secondary" onClick={() => navigate(-1)}>Batal</Button>
          <Button type="submit" loading={loading} disabled={saved}>
            {!loading && <Save size={16} />} Simpan Data Tentor
          </Button>
        </div>
      </form>

      <SubjectPickerModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        selectedSubjects={formData.selectedSubjects}
        onSelect={handleToggleSubject}
      />
    </div>
  );
}
