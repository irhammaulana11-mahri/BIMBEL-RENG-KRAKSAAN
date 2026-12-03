import { useEffect, useState } from "react";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import { Plus, Layers, CheckCircle, XCircle } from "lucide-react";
import { getFaqs, deleteFaq } from "@/services/admin/website/faqService";
import FaqTable from "../../../components/admin/website/faq/FaqTable";
import FaqModal from "../../../components/admin/website/faq/FaqModal";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";


export default function FaqPage() {
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const response = await getFaqs();
      setFaqs(response.data.data || []);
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
    const ok = await confirm.delete({ title: "Hapus FAQ?", message: "Tanya jawab ini akan dihapus dari website." });
    if (!ok) return;
    try {
      await deleteFaq(id);
      showSuccess("FAQ dihapus.");
      loadData();
    } catch (error) {
      showError(getApiErrorMessage(error, "Gagal menghapus data."));
    }
  };

  const activeCount = faqs.filter((item) => item.is_active).length;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <PageHeader
        title="Manajemen FAQ"
        description="Kelola daftar pertanyaan umum (Frequently Asked Questions) untuk mempermudah calon wali murid mendapatkan informasi."
        actions={
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <RefreshButton onClick={loadData} loading={loading} />
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" /> Tambah FAQ Baru
            </Button>
          </div>
        }
      />

      {/* Baris Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total FAQ" value={faqs.length} desc="Pertanyaan terdaftar" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="FAQ Aktif" value={activeCount} desc="Tayang di landing page" icon={CheckCircle} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Nonaktif" value={faqs.length - activeCount} desc="Draft / Arsip internal" icon={XCircle} colorClass="bg-red-50 text-red-700" />
      </div>

      {/* Kontainer Utama Tabel */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Render Komponen Tabel Pecahan */}
        <FaqTable 
          data={faqs}
          loading={loading}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

      </div>

      <FaqModal open={openModal} onClose={() => setOpenModal(false)} data={selected} onSuccess={loadData}/>
    </div>
  );
}