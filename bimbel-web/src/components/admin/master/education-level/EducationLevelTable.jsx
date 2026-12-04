import { Fragment } from "react";
import ExpandCollapseButton from "@/components/ui/table/ExpandCollapseButton";
import { Pencil, Power, CheckCircle, XCircle, ChevronDown, ChevronRight } from "lucide-react";
import { TableLoading, TableEmpty, } from "@/components/ui/table";
import TableSummary from "@/components/ui/table/TableSummary";

export default function EducationLevelTable({
  groups = [],
  loading = false,
  expanded = new Set(),
  onToggleGroup = () => {},
  onExpandAll = () => {},
  onCollapseAll = () => {},
  onEdit = () => {},
  onToggleStatus = () => {},
}) {
  const renderRow = (item) => (
        <tr
          key={item.id}
          className="hover:bg-gray-50/40 transition-colors border-b border-gray-100 last:border-0"
        >
          {/* Kolom Gabungan Display Name & Kode */}
          <td className="py-3.5 pl-[60px] pr-6">
            <div className="flex flex-col">
              <span
                className="font-bold text-gray-950 text-sm max-w-[200px] truncate"
                title={item.display_name}
              >
                {item.display_name}
              </span>
              <span className="text-xs font-mono font-bold text-gray-400 mt-0.5">
                {item.level_code || "-"}
              </span>
            </div>
          </td>

          {/* Kolom Tingkat */}
          <td className="px-6 py-4 text-center font-bold text-blue-600 text-sm whitespace-nowrap">
            {item.grade_level || "-"}
          </td>

          {/* Kolom Deskripsi */}
          <td className="px-6 py-4 text-left font-normal text-gray-600 text-sm whitespace-nowrap">
            {item.description || "-"}
          </td>

          {/* Kolom Status */}
          <td className="px-6 py-4 text-center whitespace-nowrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                item.is_active
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {item.is_active ? (
                <CheckCircle className="w-3.5 h-3.5" />
              ) : (
                <XCircle className="w-3.5 h-3.5" />
              )}
              {item.is_active ? "Aktif" : "Nonaktif"}
            </span>
          </td>

          {/* Kolom Aksi */}
          <td className="px-6 py-4 text-center w-32 whitespace-nowrap">
            <div className="flex justify-center gap-1.5">
              <button
                onClick={() => onEdit(item)}
                className="rounded-xl bg-amber-50 p-2 text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
                title="Ubah Data"
              >
                <Pencil size={16} />
              </button>
              <button
                onClick={() => onToggleStatus(item)}
                className={`rounded-xl p-2 transition-colors cursor-pointer ${
                    item.is_active
                      ? "bg-red-50 text-red-600 hover:bg-red-100"
                      : "bg-green-50 text-green-600 hover:bg-green-100"
                }`}
                title={item.is_active ? "Nonaktifkan Jenjang" : "Aktifkan Jenjang"}
              >
              <Power size={16} />
                </button>
              
            </div>
          </td>
        </tr>
  );

  return (
    <div className="overflow-hidden border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="ui-table w-full border-collapse text-left">
          <thead>
            <tr className="whitespace-nowrap border-b border-gray-100 bg-gray-50/70 text-sm font-bold uppercase tracking-wider text-gray-600">
              <th className="px-6 py-4.5 w-72">
                <ExpandCollapseButton anyOpen={expanded.size > 0} onExpandAll={onExpandAll} onCollapseAll={onCollapseAll} />
                Nama & Kode
              </th>
              <th className="px-6 py-4.5 text-center w-32">Tingkat</th>
              <th className="px-6 py-4.5">Deskripsi</th>
              <th className="px-6 py-4.5 text-center w-36">Status</th>
              <th className="px-6 py-4.5 text-center w-36">Aksi</th>
            </tr>
          </thead>

          {loading ? (
            <TableLoading
              colSpan={5}
              message="Memuat data, mohon ditunggu beberapa saat..."
            />
          ) : groups.length === 0 ? (
            <TableEmpty
              colSpan={5}
              title="Belum ada data jenjang"
              description="Tidak ada jenjang yang terdaftar atau cocok dengan filter."
            />
          ) : (
            <tbody className="divide-y divide-gray-50 text-base font-medium text-gray-700">
              {groups.map(({ jenjang, items, activeCount }) => {
                const inactive = items.length - activeCount;
                const open = expanded.has(jenjang);
                const Chevron = open ? ChevronDown : ChevronRight;

                return (
                  <Fragment key={jenjang}>
                    <tr className="border-b border-gray-100">
                      <td colSpan={5} className="bg-slate-100 p-0">
                        <button
                          type="button"
                          onClick={() => onToggleGroup(jenjang)}
                          aria-expanded={open}
                          className="flex w-full items-center gap-3 px-6 py-3 text-left cursor-pointer"
                        >
                          <span className="flex w-6 justify-center">
                            <Chevron size={16} className="text-slate-500" />
                          </span>
                          <span className="font-extrabold text-slate-800">{jenjang}</span>
                          <span className="text-xs font-semibold text-slate-500">
                            {items.length} tingkat · {activeCount} aktif
                          </span>
                          {inactive > 0 && (
                            <span className="ml-auto rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700">
                              {inactive} nonaktif
                            </span>
                          )}
                        </button>
                      </td>
                    </tr>
                    {open && items.map(renderRow)}
                  </Fragment>
                );
              })}
            </tbody>
          )}
        </table>
      </div>

      {!loading && groups.length > 0 && (
        <TableSummary
          items={[
            { count: groups.length, label: "jenjang" },
            { count: groups.reduce((sum, g) => sum + g.items.length, 0), label: "tingkat" },
          ]}
        />
      )}
    </div>
  );
}