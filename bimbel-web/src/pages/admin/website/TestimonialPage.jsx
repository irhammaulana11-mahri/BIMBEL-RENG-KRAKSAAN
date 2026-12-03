import { useEffect, useState } from "react";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import { Plus, Layers, CheckCircle, XCircle } from "lucide-react";
import { getTestimonials, deleteTestimonial } from "@/services/admin/website/testimonialService";
import TestimonialTable from "../../../components/admin/website/testimonial/TestimonialTable";
import TestimonialModal from "../../../components/admin/website/testimonial/TestimonialModal";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";


export default function TestimonialPage() {
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await getTestimonials();
      setTestimonials(response.data.data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setSelected(null);
    setOpenModal(true);
  };

  const handleEdit = (item) => {
    setSelected(item);
    setOpenModal(true);
  };

  const handleDelete = async (id) => {
    const ok = await confirm.delete({ title: "Hapus Testimoni?", message: "Testimoni ini akan dihapus dari halaman utama website." });
    if (!ok) return;
    try {
      await deleteTestimonial(id);
      showSuccess("Testimoni dihapus.");
      loadData();
    } catch (error) {
      showError(getApiErrorMessage(error, "Gagal menghapus data."));
    }
  };

  const activeCount = testimonials.filter((item) => item.is_active).length;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <PageHeader
        title="Manajemen Testimoni"
        description="Kelola ulasan tingkat kepuasan, kisah sukses alumni, dan apresiasi wali murid untuk kredibilitas brand publik."
        actions={
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <RefreshButton onClick={loadData} loading={loading} />
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" /> Tambah Testimoni
            </Button>
          </div>
        }
      />

      {/* Baris Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total Ulasan" value={testimonials.length} desc="Kumulatif kepuasan siswa" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Testimoni Tayang" value={activeCount} desc="Aktif di landing page" icon={CheckCircle} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Ditangguhkan" value={testimonials.length - activeCount} desc="Disimpan sebagai arsip" icon={XCircle} colorClass="bg-red-50 text-red-700" />
      </div>

      {/* Wadah Utama Tunggal Pembungkus Konten Tabel Terpisah */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Render Komponen Tabel Terpisah */}
        <TestimonialTable 
          data={testimonials}
          loading={loading}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

      </div>

      <TestimonialModal open={openModal} onClose={() => setOpenModal(false)} data={selected} onSuccess={loadData}/>
    </div>
  );
}