import { useEffect, useState } from "react";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import { Plus, Layers, CheckCircle, XCircle } from "lucide-react";
import { getPackages, deletePackage } from "@/services/admin/website/packageService";
import PackageTable from "../../../components/admin/website/package/PackageTable";
import PackageModal from "../../../components/admin/website/package/PackageModal";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";


export default function PackagePage() {
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [selected, setSelected] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await getPackages();
      setPackages(res.data.data || []);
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

  const handleEdit = (item) => {
    setSelected(item);
    setOpenModal(true);
  };

  const handleDelete = async (id) => {
    const ok = await confirm.delete({ title: "Hapus Paket?", message: "Paket bimbingan ini akan dihapus." });
    if (!ok) return;
    try {
      await deletePackage(id);
      showSuccess("Paket dihapus.");
      loadData();
    } catch (error) {
      showError(getApiErrorMessage(error, "Gagal menghapus data."));
    }
  };

  const activeCount = packages.filter((x) => x.is_active).length;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <PageHeader
        title="Manajemen Paket"
        description="Kelola paket bimbingan belajar, standarisasi limit pertemuan, jenis absensi, dan skema harga wali murid."
        actions={
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <RefreshButton onClick={loadData} loading={loading} />
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" /> Tambah Paket Baru
            </Button>
          </div>
        }
      />

      {/* Row Kartu Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total Paket" value={packages.length} desc="Katalog program terdaftar" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Paket Aktif" value={activeCount} desc="Tersedia untuk pendaftaran" icon={CheckCircle} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Paket Nonaktif" value={packages.length - activeCount} desc="Arsip program lama" icon={XCircle} colorClass="bg-red-50 text-red-700" />
      </div>

      {/* Wadah Utama Tunggal Pembungkus Tabel */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Render Komponen Tabel Baru */}
        <PackageTable 
          data={packages} 
          loading={loading} 
          onEdit={handleEdit} 
          onDelete={handleDelete} 
        />


      </div>

      <PackageModal open={openModal} onClose={() => setOpenModal(false)} data={selected} onSuccess={loadData}/>
    </div>
  );
}