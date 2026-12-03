import { useEffect, useState } from "react";
import { Plus, Search, Pencil, KeyRound, Power, Trash2, Copy, ChevronLeft, ChevronRight, Shield, Users, UserCheck, GraduationCap } from "lucide-react";
import Toast from "../../../components/ui/Toast";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";
import Badge from "../../../components/ui/Badge";
import ModalShell from "../../../components/ui/ModalShell";
import StatCard from "../../../components/ui/StatCard";
import { EmptyState, TableSkeleton } from "../../../components/ui/StateViews";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import UserFormModal from "../../../components/admin/settings/UserFormModal";
import { getUsers, createUser, updateUser, toggleUserStatus, resetUserPassword, deleteUser, ROLE_BADGE } from "@/services/admin/userService";
import { getApiErrorMessage } from "@/utils/apiError";
import TablePagination from "@/components/ui/table/TablePagination";
import useClientPagination from "@/hooks/useClientPagination";

const PROFILE_LABEL = { tentor: "Profil tentor", orang_tua: "Profil orang tua", siswa: "Siswa" };

export default function UserPage() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [summary, setSummary] = useState([]);
  const [filters, setFilters] = useState({ keyword: "", role: "", status: "", page: 1 });
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, user: null });
  const [credential, setCredential] = useState(null);
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();

  const load = async () => {
    try {
      const res = await getUsers({ ...filters, per_page: 15 });
      setRows(res.data.data || []);
      setMeta(res.data.meta);
      setSummary(res.data.summary || []);
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal memuat daftar akun."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  // Dipanggil modal; error dilempar kembali agar tampil di modal
  const handleSubmit = async (form) => {
    const res = modal.user ? await updateUser(modal.user.id, form) : await createUser(form);
    setModal({ open: false, user: null });
    showSuccess(res.data.message);
    load();
  };

  const runAction = async (action, fallback) => {
    try {
      const res = await action();
      showSuccess(res.data.message);
      load();
      return res;
    } catch (err) {
      showError(getApiErrorMessage(err, fallback));
      return null;
    }
  };

  const handleToggle = async (user) => {
    const ok = await confirm.confirm({
      title: user.is_active ? "Nonaktifkan Akun?" : "Aktifkan Akun?",
      message: user.is_active ? `${user.name} tidak bisa login dan langsung dikeluarkan dari semua perangkat.` : `${user.name} dapat login kembali.`,
      confirmText: user.is_active ? "Ya, Nonaktifkan" : "Ya, Aktifkan",
      variant: user.is_active ? "danger" : "success",
    });
    if (ok) runAction(() => toggleUserStatus(user.id), "Gagal mengubah status akun.");
  };

  const handleReset = async (user) => {
    const ok = await confirm.confirm({
      title: "Reset Password?",
      message: `Password ${user.name} akan diganti password sementara dan semua sesi login dikeluarkan.`,
      confirmText: "Ya, Reset",
      variant: "warning",
    });
    if (!ok) return;
    const res = await runAction(() => resetUserPassword(user.id), "Gagal mereset password.");
    if (res) setCredential({ name: user.name, email: user.email, password: res.data.temporary_password });
  };

  const handleDelete = async (user) => {
    const ok = await confirm.delete({
      title: "Hapus Akun?",
      message: user.profile?.type === "siswa"
        ? `Akun login ${user.name} dihapus. Data siswa tetap ada dan bisa diberi akun baru.`
        : `Akun ${user.name} dihapus permanen.`,
    });
    if (ok) runAction(() => deleteUser(user.id), "Gagal menghapus akun.");
  };

  const copyCredential = async () => {
    try {
      await navigator.clipboard.writeText(`Login Bimbel Reng Kraksaan\nEmail: ${credential.email}\nPassword: ${credential.password}`);
      showSuccess("Kredensial disalin.");
    } catch {
      showError("Gagal menyalin. Salin manual dari layar.");
    }
  };

  // Paginasi tabel di sisi browser (data dimuat sekaligus)
  const { pageRows, pagination, onPageChange } = useClientPagination(rows || []);

  const totalAccounts = summary.reduce((sum, s) => sum + (s.total || 0), 0);
  const totalInactive = summary.reduce((sum, s) => sum + (s.inactive || 0), 0);
  const totalActive = totalAccounts - totalInactive;
  const byRole = Object.fromEntries(summary.map((s) => [s.role, s]));
  const staffTotal = (byRole.super_admin?.total || 0) + (byRole.admin?.total || 0);
  const tentorTotal = byRole.tentor?.total || 0;
  const studentCount = byRole.siswa?.total || 0;
  const parentCount = byRole.orang_tua?.total || 0;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />
      <PageHeader
        title="Manajemen Akun"
        description="Akun login seluruh pengguna: aktif/nonaktif, reset password, staf Admin, dan akun login siswa."
        actions={
          <div className="flex items-center gap-2 shrink-0">
            <RefreshButton onClick={() => { setLoading(true); load(); }} loading={loading} />
            <Button onClick={() => setModal({ open: true, user: null })} size="lg">
              <Plus className="w-4 h-4" /> Tambah Akun
            </Button>
          </div>
        }
      />

      {summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Akun"
            value={totalAccounts}
            desc={`${totalActive} aktif • ${totalInactive} nonaktif`}
            icon={Users}
            colorClass="bg-brand-50 text-brand-600"
          />
          <StatCard
            title="Staf & Admin"
            value={staffTotal}
            desc={`${byRole.super_admin?.total || 0} super admin • ${byRole.admin?.total || 0} admin`}
            icon={Shield}
            colorClass="bg-rose-50 text-rose-600"
          />
          <StatCard
            title="Akun Tentor"
            value={tentorTotal}
            desc={`${tentorTotal - (byRole.tentor?.inactive || 0)} aktif mengajar`}
            icon={UserCheck}
            colorClass="bg-indigo-50 text-indigo-600"
          />
          <StatCard
            title="Siswa & Orang Tua"
            value={studentCount + parentCount}
            desc={`${studentCount} siswa • ${parentCount} orang tua`}
            icon={GraduationCap}
            colorClass="bg-emerald-50 text-emerald-600"
          />
        </div>
      )}

      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 p-4 border-b border-slate-100 bg-slate-50/50">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={filters.keyword} onChange={(e) => setFilter({ keyword: e.target.value })} placeholder="Cari nama, email, atau no. HP..." className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm bg-white focus:outline-none focus:border-brand-500" />
          </div>
          <select value={filters.role} onChange={(e) => setFilter({ role: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-brand-500">
            <option value="">Semua peran ({summary.reduce((sum, s) => sum + s.total, 0)})</option>
            {summary.map((s) => (
              <option key={s.role} value={s.role}>
                {s.label} ({s.total}){s.inactive > 0 ? ` • ${s.inactive} nonaktif` : ""}
              </option>
            ))}
          </select>
          <select value={filters.status} onChange={(e) => setFilter({ status: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-brand-500">
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="ui-table w-full text-left text-sm min-w-[820px]">
            <thead className="bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase border-b border-slate-100">
              <tr><th className="p-4">Nama / Email</th><th className="p-4">Peran</th><th className="p-4">Terhubung ke</th><th className="p-4 text-center">Status</th><th className="p-4 text-center">Aksi</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <TableSkeleton rows={5} cols={5} />
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState icon={Users} title="Tidak ada akun" description="Belum ada akun yang sesuai dengan filter saat ini." />
                  </td>
                </tr>
              ) : pageRows.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="p-4">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">{u.name}{u.is_self && <Badge tone="neutral">Anda</Badge>}</p>
                    <p className="text-xs text-slate-500">{u.email || "-"}{u.phone && ` • ${u.phone}`}</p>
                  </td>
                  <td className="p-4"><span className={`px-2 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${ROLE_BADGE[u.role_name] || "bg-slate-100 text-slate-600"}`}>{u.is_staff && <Shield size={12} />}{u.role_label}</span></td>
                  <td className="p-4 text-xs text-slate-600">
                    {u.profile ? <><p className="font-semibold text-slate-800">{u.profile.name}</p><p className="text-slate-400">{PROFILE_LABEL[u.profile.type]}{u.profile.detail && ` • ${u.profile.detail}`}</p></> : <span className="text-slate-400">{u.is_staff ? "Staf" : "-"}</span>}
                  </td>
                  <td className="p-4 text-center">
                    <Badge tone={u.is_active ? "success" : "neutral"}>{u.is_active ? "Aktif" : "Nonaktif"}</Badge>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-center gap-1">
                      <button onClick={() => setModal({ open: true, user: u })} className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg" title="Ubah"><Pencil className="w-4 h-4" /></button>
                      {!u.is_self && (
                        <>
                          <button onClick={() => handleReset(u)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="Reset password"><KeyRound className="w-4 h-4" /></button>
                          <button onClick={() => handleToggle(u)} className={`p-2 rounded-lg ${u.is_active ? "text-slate-500 hover:bg-slate-100" : "text-emerald-600 hover:bg-emerald-50"}`} title={u.is_active ? "Nonaktifkan" : "Aktifkan"}><Power className="w-4 h-4" /></button>
                          {!["tentor", "orang_tua"].includes(u.profile?.type) && (
                            <button onClick={() => handleDelete(u)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination pagination={pagination} onPageChange={onPageChange} label="data" />

        {meta.last_page > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-slate-100 text-xs text-slate-500">
            <span>Halaman {meta.current_page} dari {meta.last_page} • {meta.total} akun</span>
            <div className="flex gap-2">
              <button disabled={meta.current_page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))} className="p-2 border rounded-lg disabled:opacity-40"><ChevronLeft size={14} /></button>
              <button disabled={meta.current_page >= meta.last_page} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))} className="p-2 border rounded-lg disabled:opacity-40"><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>

      <UserFormModal open={modal.open} user={modal.user} onClose={() => setModal({ open: false, user: null })} onSubmit={handleSubmit} />

      <ModalShell
        open={Boolean(credential)}
        title="Password Sementara"
        description={credential?.name}
        onClose={() => setCredential(null)}
        maxWidth="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={copyCredential} className="flex-1"><Copy size={14} /> Salin</Button>
            <Button onClick={() => setCredential(null)} className="flex-1">Selesai</Button>
          </>
        }
      >
        {credential && (
          <div className="space-y-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm space-y-1">
              <p>Email: <b>{credential.email}</b></p>
              <p>Password: <b className="font-mono">{credential.password}</b></p>
            </div>
            <p className="text-[11px] text-slate-500">Password hanya tampil sekali. Minta pemilik akun menggantinya setelah login.</p>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
