import { useState } from "react";
import { Eye, ExternalLink, MoreVertical, Pencil, Power, Trash2, AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";
import TableEmpty from "@/components/ui/table/TableEmpty";
import TableLoading from "@/components/ui/table/TableLoading";
import TablePagination from "@/components/ui/table/TablePagination";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";
import { hasContent, materialTypeKey } from "@/utils/material";

const COLUMNS = ["Materi", "Mapel / Bab", "Jenis", "Dipakai", "Status", "Aksi"];

export default function MaterialTable({ rows, loading, filtered, pagination, onPageChange, onOpen, onEdit, onToggle, onDelete }) {
  const [menuId, setMenuId] = useState(null);

  return (
    <div className="border border-gray-200 rounded-2xl bg-white">
      <div className="overflow-x-auto">
        <table className="ui-table w-full text-left text-sm min-w-[880px]">
          <thead>
            <tr>
              {COLUMNS.map((label) => <th key={label} className="p-4">{label}</th>)}
            </tr>
          </thead>
          {loading ? (
            <TableLoading colSpan={COLUMNS.length} message="Memuat materi..." />
          ) : rows.length === 0 ? (
            <TableEmpty
              colSpan={COLUMNS.length}
              title={filtered ? "Tidak ada materi yang cocok" : "Belum ada materi"}
              description={filtered ? "Ubah kata kunci atau filter." : "Tambahkan materi pertama lewat tombol Tambah Materi."}
            />
          ) : (
            <tbody className="divide-y divide-gray-100">
              {rows.map((m, index) => {
                const type = MATERIAL_TYPES[materialTypeKey(m.material_type)];
                const used = m.usage_count > 0;
                // Dua baris terbawah membuka menu ke atas agar tidak terpotong
                const upward = rows.length > 2 && index >= rows.length - 2;

                return (
                  <tr key={m.id} className="hover:bg-gray-50/50">
                    <td className="p-4 max-w-[280px]">
                      <p className="font-bold text-gray-900">{m.title}</p>
                      {m.description && <p className="text-xs text-gray-500 truncate" title={m.description}>{m.description}</p>}
                      <p className="text-xs text-gray-400">{[m.duration_minutes && `${m.duration_minutes} menit`, m.tentor_name].filter(Boolean).join(" • ")}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-gray-800">{m.subject_name}{m.education_level && <span className="text-gray-400 font-medium"> • {m.education_level}</span>}</p>
                      <p className="text-xs text-gray-500">Bab: {m.curriculum_title}</p>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className={`px-2 py-1 rounded-lg border text-xs font-bold ${type?.badgeBg || "bg-gray-50 text-gray-600 border-gray-200"}`}>{type?.badgeLabel || m.material_type}</span>
                      {!hasContent(m) && <p className="flex items-center gap-1 text-xs font-bold text-amber-700 mt-1.5"><AlertTriangle size={12} /> Tanpa berkas</p>}
                    </td>
                    <td className="p-4 whitespace-nowrap font-semibold text-gray-700">{used ? `${m.usage_count} sesi` : "-"}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${m.is_active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{m.is_active ? "Aktif" : "Nonaktif"}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <Button variant="secondary" size="sm" disabled={!hasContent(m)} onClick={() => onOpen(m)}>
                          {m.file_path ? <Eye size={14} /> : <ExternalLink size={14} />} {m.file_path ? "Lihat" : "Buka"}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => onEdit(m)}><Pencil size={14} /> Ubah</Button>
                        <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenuId(null)}>
                          <Button variant="ghost" size="sm" aria-label={`Aksi lain untuk ${m.title}`} aria-expanded={menuId === m.id} onClick={() => setMenuId(menuId === m.id ? null : m.id)}>
                            <MoreVertical size={16} />
                          </Button>
                          {menuId === m.id && (
                            <div className={`absolute right-0 z-20 w-56 rounded-xl border border-gray-100 bg-white p-1.5 shadow-xl ${upward ? "bottom-full mb-1" : "top-full mt-1"}`}>
                              <MenuItem icon={Power} onClick={() => { setMenuId(null); onToggle(m); }}>{m.is_active ? "Nonaktifkan" : "Aktifkan"}</MenuItem>
                              <MenuItem icon={Trash2} danger disabled={used} onClick={() => { setMenuId(null); onDelete(m); }}>Hapus</MenuItem>
                              {used && <p className="px-3 pb-1 text-xs text-gray-400">Sudah dipakai di sesi, nonaktifkan saja.</p>}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          )}
        </table>
      </div>
      <TablePagination pagination={pagination} onPageChange={onPageChange} label="materi" />
    </div>
  );
}

function MenuItem({ icon: Icon, danger, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      // Safari tidak memfokuskan tombol saat diklik; cegah menu tertutup sebelum klik diproses
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`w-full flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${danger ? "text-red-600 hover:bg-red-50" : "text-gray-700 hover:bg-gray-50"}`}
    >
      <Icon size={14} /> {children}
    </button>
  );
}
