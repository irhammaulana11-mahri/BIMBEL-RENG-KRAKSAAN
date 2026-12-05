import { Eye, Pencil, Power, Trash2, AlertTriangle } from "lucide-react";
import TableEmpty from "@/components/ui/table/TableEmpty";
import TableLoading from "@/components/ui/table/TableLoading";
import TablePagination from "@/components/ui/table/TablePagination";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";
import { hasContent, materialTypeKey } from "@/utils/material";

const COLUMNS = ["Materi", "Mapel / Bab", "Jenis", "Dipakai", "Status", "Aksi"];
// Gaya tombol aksi yang sama dengan tabel lain
const ACTION = "rounded-xl p-2 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed";

export default function MaterialTable({ rows, loading, filtered, pagination, onPageChange, onOpen, onEdit, onToggle, onDelete }) {
  return (
    <div className="border border-gray-200 rounded-2xl bg-white">
      <div className="overflow-x-auto">
        <table className="ui-table w-full text-left text-sm min-w-[880px]">
          <thead>
            <tr>
              {COLUMNS.map((label) => <th key={label} className={`p-4 ${label === "Aksi" ? "!text-right" : ""}`}>{label}</th>)}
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
              {rows.map((m) => {
                const type = MATERIAL_TYPES[materialTypeKey(m.material_type)];
                const used = m.usage_count > 0;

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
                      <div className="flex items-center justify-end gap-1.5">
                        <ActionButton label={!hasContent(m) ? "Belum ada berkas" : m.file_path ? "Pratinjau materi" : "Buka tautan"} tone="bg-blue-50 text-blue-600 hover:bg-blue-100" disabled={!hasContent(m)} onClick={() => onOpen(m)} icon={Eye} />
                        <ActionButton label="Ubah materi" tone="bg-amber-50 text-amber-600 hover:bg-amber-100" onClick={() => onEdit(m)} icon={Pencil} />
                        <ActionButton
                          label={m.is_active ? "Nonaktifkan materi" : "Aktifkan materi"}
                          tone={m.is_active ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-green-50 text-green-600 hover:bg-green-100"}
                          onClick={() => onToggle(m)}
                          icon={Power}
                        />
                        <ActionButton label={used ? "Sudah dipakai di sesi, nonaktifkan saja" : "Hapus materi"} tone="bg-gray-100 text-gray-600 hover:bg-red-100 hover:text-red-600" disabled={used} onClick={() => onDelete(m)} icon={Trash2} />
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

function ActionButton({ label, tone, icon: Icon, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} className={`${ACTION} ${tone}`} {...props}>
      <Icon size={16} />
    </button>
  );
}
