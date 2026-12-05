import { Eye } from "lucide-react";
import { TrendBadge } from "@/components/report/ReportCardView";
import { formatScore, formatPercent } from "@/services/academic/progressReportService";
import { completenessLabels, recordedSessions } from "@/utils/report";
import TablePagination from "@/components/ui/table/TablePagination";
import TableEmpty from "@/components/ui/table/TableEmpty";
import TableLoading from "@/components/ui/table/TableLoading";
import useClientPagination from "@/hooks/useClientPagination";

/** Daftar rekap bulanan (hanya baca). */
export default function RecapList({ data, loading, onOpen }) {
  const { pageRows, pagination, onPageChange } = useClientPagination(data);

  return (
    <div className="overflow-x-auto">
      <table className="ui-table w-full text-left border-collapse min-w-[760px]">
        <thead>
          <tr className="border-b border-gray-100 bg-gray-50/50 text-xs font-semibold uppercase tracking-wider text-gray-600">
            <th className="p-4">Siswa / Kelas</th>
            <th className="p-4 text-center">Kehadiran</th>
            <th className="p-4 text-center">Rerata Nilai</th>
            <th className="p-4 text-center">Tren</th>
            <th className="p-4 text-center">Catatan Tentor</th>
            <th className="p-4 text-center">Aksi</th>
          </tr>
        </thead>
        {loading ? (
          <TableLoading colSpan={6} message="Memuat rekap..." />
        ) : data.length === 0 ? (
          <TableEmpty colSpan={6} title="Belum ada rekap" description="Tidak ada siswa pada filter ini." />
        ) : (
          <tbody className="divide-y divide-gray-50 text-sm text-gray-700">
            {pageRows.map((row) => (
              <tr key={`${row.class_id}-${row.student_id}`} className="hover:bg-gray-50/50">
                <td className="p-4">
                  <p className="font-bold text-gray-900">{row.student_name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{row.class_name}</p>
                  {completenessLabels(row).map((label) => (
                    <span key={label} className={`inline-block mt-1 mr-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${row.has_data ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-600"}`}>{label}</span>
                  ))}
                </td>
                <td className="p-4 text-center">
                  <p className="font-bold text-gray-900">{formatPercent(row.attendance_percentage)}</p>
                  <p className="text-[11px] text-gray-500">{row.hadir} dari {recordedSessions(row)} sesi</p>
                </td>
                <td className="p-4 text-center">
                  <p className="font-bold text-gray-900">{formatScore(row.exam_average)}</p>
                  <p className="text-[11px] text-gray-500">{row.exam_count} ujian</p>
                </td>
                <td className="p-4 text-center"><TrendBadge trend={row.exam_trend} /></td>
                <td className="p-4 text-center text-xs font-bold">{row.notes_filled}/{row.subjects_count} mapel</td>
                <td className="p-4 text-center">
                  <button type="button" onClick={() => onOpen(row)} className="px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer">
                    <Eye className="w-3.5 h-3.5" /> Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        )}
      </table>
      <TablePagination pagination={pagination} onPageChange={onPageChange} label="data" />
    </div>
  );
}
