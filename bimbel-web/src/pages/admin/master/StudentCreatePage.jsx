import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Save, UserPlus } from "lucide-react";

import StudentForm from "../../../components/admin/master/student/StudentForm";
import { useEducationLevels } from "../../../components/admin/master/student/StudentLevelFields";
import { createStudent } from "../../../services/admin/studentService";
import { getAllParents } from "../../../services/admin/parentService";
import Toast from "../../../components/ui/Toast";
import Button from "../../../components/ui/Button";
import PageHeader from "../../../components/ui/PageHeader";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage, toFieldErrors } from "@/utils/apiError";
import { toStudentLevel } from "@/utils/student";

export default function StudentCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState(() => ({
    parent_id: searchParams.get("parent") ?? "",
    full_name: "",
    gender: "",
    birth_date: "",
    levelId: "",
    rombel: "",
    school_name: "",
  }));
  const [errors, setErrors] = useState({});
  const [parents, setParents] = useState([]);
  const [parentsLoading, setParentsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const { levels, failed: levelsFailed } = useEducationLevels();
  const { toast, showSuccess, showError, hideToast } = useToast();

  useEffect(() => {
    getAllParents()
      .then(setParents)
      .catch(() => showError("Gagal memuat data orang tua / wali."))
      .finally(() => setParentsLoading(false));
  }, [showError]);

  useEffect(() => {
    if (levelsFailed) showError("Gagal memuat data tingkat kelas.");
  }, [levelsFailed, showError]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined, ...(field === "levelId" && { grade: undefined }) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { levelId, rombel, ...values } = form;

    try {
      setLoading(true);
      setErrors({});
      await createStudent({
        ...values,
        full_name: values.full_name.trim(),
        birth_date: values.birth_date || null,
        ...toStudentLevel(levels, levelId, rombel),
      });
      setSaved(true); // tombol tetap nonaktif sampai pindah halaman agar tidak tersimpan dua kali
      showSuccess("Murid berhasil didaftarkan.");
      setTimeout(() => navigate(-1), 1500);
    } catch (error) {
      setErrors(toFieldErrors(error));
      showError(getApiErrorMessage(error, "Gagal mendaftarkan murid."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-card space-y-6">
      <Toast {...toast} onClose={hideToast} />

      <PageHeader
        icon={UserPlus}
        title="Daftarkan Murid Baru"
        description="Pilih wali, lalu lengkapi biodata dan sekolah. Tanda * wajib diisi. NIS dibuat otomatis."
        actions={
          <Button variant="secondary" onClick={() => navigate(-1)} className="self-start md:self-auto shrink-0">
            <ArrowLeft size={16} /> Kembali
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <StudentForm
          form={form}
          errors={errors}
          parents={parents}
          parentsLoading={parentsLoading}
          levels={levels}
          onChange={handleChange}
        />

        <div className="sticky bottom-0 z-10 flex justify-end gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-md">
          <Button variant="secondary" onClick={() => navigate(-1)}>Batal</Button>
          <Button type="submit" loading={loading} disabled={saved}>
            {!loading && <Save size={16} />} Simpan Murid
          </Button>
        </div>
      </form>
    </div>
  );
}
