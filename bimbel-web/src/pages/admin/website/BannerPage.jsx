import { useEffect, useState } from "react";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import { Plus, Layers, CheckCircle, XCircle } from "lucide-react";
import { getBanners, deleteBanner } from "@/services/admin/website/bannerService";
import BannerTable from "../../../components/admin/website/banner/BannerTable";
import BannerModal from "../../../components/admin/website/banner/BannerModal";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";


export default function BannerPage() {
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [selected, setSelected] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getBanners();
      setBanners(res.data.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = () => {
    setSelected(null);
    setOpenModal(true);
  };

  const handleEdit = (banner) => {
    setSelected(banner);
    setOpenModal(true);
  };

  const handleDelete = async (id) => {
    const ok = await confirm.delete({ title: "Hapus Banner?", message: "Banner ini akan dihapus dari halaman publik." });
    if (!ok) return;
    try {
      await deleteBanner(id);
      showSuccess("Banner dihapus.");
      loadData();
    } catch (error) {
      showError(getApiErrorMessage(error, "Gagal menghapus data."));
    }
  };

  const activeCount = banners.filter((x) => x.is_active).length;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <PageHeader
        title="Manajemen Banner"
        description="Kelola banner promosi, info pendaftaran, dan pengumuman visual untuk halaman utama website."
        actions={
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <RefreshButton onClick={loadData} loading={loading} />
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" /> Tambah Banner
            </Button>
          </div>
        }
      />

      {/* Baris Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total Koleksi Banner" value={banners.length} desc="Tercatat di basis data" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Banner Tayang (Aktif)" value={activeCount} desc="Muncul di slide utama" icon={CheckCircle} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Banner Ditangguhkan" value={banners.length - activeCount} desc="Disimpan sebagai arsip" icon={XCircle} colorClass="bg-red-50 text-red-700" />
      </div>

      {/* Wadah Utama Tunggal Pembungkus Konten Tabel Pecahan */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Render Komponen Tabel Terpisah */}
        <BannerTable 
          data={banners}
          loading={loading}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />

      </div>

      {/* Modal Form */}
      <BannerModal open={openModal} onClose={() => setOpenModal(false)} data={selected} onSuccess={loadData}/>
    </div>

  );
}