import { Eye, Pencil, UserCheck, UserX, Power, ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { Fragment } from "react";
import ExpandCollapseButton from "@/components/ui/table/ExpandCollapseButton";
import { TableLoading,TableEmpty,} from "@/components/ui/table";
import TableSummary from "@/components/ui/table/TableSummary";


export default function SubjectTable({ 
    tree = [],
    expanded = new Set(),
    onToggleGroup = () => {},
    onExpandAll = () => {},
    onCollapseAll = () => {},
    loading = false,
    onPreview = () => {},
    onEdit = () => {},
    // onDelete = () => {},
    onToggleStatus = () => {},
}) {

  const renderRow = (subject) => (
      <tr key={subject.id} className="hover:bg-gray-50/40 transition-colors border-b border-gray-100 last:border-0">        
        <td className="py-3.5 pl-20 pr-6">
          <div className="flex flex-col">
            <span className="font-bold text-gray-950 text-sm max-w-[240px] truncate" title={subject.name}>
              {subject.name || "-"}
            </span>
            <span className="text-xs font-mono font-bold text-gray-400 mt-0.5">
              {subject.code}
            </span>
            {!subject.curriculums_count && (
              <span className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                <AlertTriangle className="w-3 h-3" /> Belum ada kurikulum
              </span>
            )}
          </div>
        </td>
        <td className="px-6 py-4 text-gray-600 text-sm max-w-[320px] truncate" title={subject.description}>{subject.description || "-"}</td>
        <td className="px-4 py-4 text-center whitespace-nowrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
              subject.is_active
                ? "bg-green-50 text-green-700 border border-green-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {subject.is_active ? (
              <UserCheck className="w-3.5 h-3.5" />
            ) : (
              <UserX className="w-3.5 h-3.5" />
            )}
            {subject.is_active ? "Aktif" : "Nonaktif"}
          </span>
        </td>

        <td className="px-6 py-4 text-center w-32 whitespace-nowrap">
          <div className="flex justify-center gap-1.5">
            <button
              onClick={() => onPreview(subject)}
              className="rounded-xl bg-blue-50 p-2 text-blue-600 hover:bg-blue-100 transition-colors"
              title="Buka Detail"
            >
              <Eye size={16} />
            </button>
            <button
              onClick={() => onEdit(subject)}
              className="rounded-xl bg-amber-50 p-2 text-amber-600 hover:bg-amber-100 transition-colors"
              title="Ubah Data"
            >
              <Pencil size={16} />
            </button>
            {/* <button
              onClick={() => onDelete(subject.id)}
              className="rounded-xl bg-red-50 p-2 text-red-600 hover:bg-red-100 transition-colors"
              title="Hapus Data"
            >
              <Trash2 size={16} />
            </button> */}
            <button
              onClick={() => onToggleStatus(subject)}
              className={`rounded-xl p-2 transition-colors cursor-pointer ${
                subject.is_active
                  ? "bg-red-50 text-red-600 hover:bg-red-100"
                  : "bg-green-50 text-green-600 hover:bg-green-100"
              }`}
              title={subject.is_active ? "Nonaktifkan Mapel" : "Aktifkan Mapel"}
            >
              <Power size={16} />
            </button>
          </div>
        </td>
      </tr>
  );



  // Baris judul kelompok; tingkat tanpa mapel tidak bisa dibuka
  const renderGroupRow = (node, { depth, summary, empty = false }) => {
    const open = expanded.has(node.key);
    const Chevron = open ? ChevronDown : ChevronRight;

    return (
      <tr className="border-b border-gray-100">
        <td colSpan={4} className={`p-0 ${depth === 0 ? "bg-slate-100" : "bg-slate-50"}`}>
          <button
            type="button"
            onClick={() => onToggleGroup(node.key)}
            disabled={empty}
            aria-expanded={empty ? undefined : open}
            className={`flex w-full flex-wrap items-center gap-3 py-3 pr-6 text-left cursor-pointer disabled:cursor-default ${
              depth === 0 ? "pl-6" : "pl-12"
            }`}
          >
            <Chevron size={16} className={empty ? "invisible" : "text-slate-500"} />
            <span className={depth === 0 ? "font-extrabold text-slate-800" : "font-bold text-slate-700"}>{node.label}</span>
            <span className="text-xs font-semibold text-slate-500">{summary}</span>
            {node.withoutCurriculum > 0 && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                <AlertTriangle className="w-3 h-3" /> {node.withoutCurriculum} tanpa kurikulum
              </span>
            )}
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="overflow-hidden border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="ui-table w-full border-collapse text-left">
          <thead>
            <tr className="whitespace-nowrap border-b border-gray-100 bg-gray-50/70 text-sm font-bold uppercase tracking-wider text-gray-600">
              <th className="px-6 py-4.5 w-80">
                <ExpandCollapseButton anyOpen={expanded.size > 0} onExpandAll={onExpandAll} onCollapseAll={onCollapseAll} />
                Mata Pelajaran
              </th>
              <th className="px-6 py-4.5">Deskripsi</th>
              <th className="px-6 py-4.5 text-center w-36">Status</th>
              <th className="px-6 py-4.5 text-center w-36">Aksi</th>
            </tr>
          </thead>

          {loading ? (
            <TableLoading colSpan={4} message="Memuat data, mohon ditunggu beberapa saat..."/>
          ) : tree.length === 0 ? (
            <TableEmpty colSpan={4}
              title="Belum ada data mata pelajaran"
              description="Tidak ada mata pelajaran yang terdaftar atau cocok dengan filter."
            />
          ) : (
            <tbody className="divide-y divide-gray-50 text-base font-medium text-gray-700">
              {tree.map((jenjang) => (
                <Fragment key={jenjang.key}>
                  {renderGroupRow(jenjang, { depth: 0, summary: `${jenjang.children.length} tingkat · ${jenjang.total} mapel` })}
                  {expanded.has(jenjang.key) && jenjang.children.map((tingkat) => (
                    <Fragment key={tingkat.key}>
                      {renderGroupRow(tingkat, {
                        depth: 1,
                        empty: tingkat.total === 0,
                        summary: tingkat.total === 0 ? "Belum ada mapel" : `${tingkat.total} mapel · ${tingkat.activeCount} aktif`,
                      })}
                      {expanded.has(tingkat.key) && tingkat.items.map(renderRow)}
                    </Fragment>
                  ))}
                </Fragment>
              ))}
            </tbody>
          )}
       </table>
      </div>

      {!loading && tree.length > 0 && (
        <TableSummary
          items={[
            { count: tree.length, label: "jenjang" },
            { count: tree.reduce((sum, node) => sum + node.total, 0), label: "mata pelajaran" },
          ]}
        />
      )}
    </div>
  );
}
