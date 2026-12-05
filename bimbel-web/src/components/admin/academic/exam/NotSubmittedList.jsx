import TableEmpty from "@/components/ui/table/TableEmpty";
import TablePagination from "@/components/ui/table/TablePagination";
import useClientPagination from "@/hooks/useClientPagination";

/** Peserta yang belum mengumpulkan ujian: belum mulai atau masih mengerjakan. */
export default function NotSubmittedList({ students }) {
  const { pageRows, pagination, onPageChange } = useClientPagination(students);

  return (
    <>
      <div className="overflow-x-auto border border-gray-200 rounded-2xl shadow-xs">
        <table className="ui-table w-full text-left border-collapse min-w-[520px]">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/50 text-sm font-semibold text-gray-600">
              <th className="p-5">Nama Lengkap Siswa</th>
              <th className="p-5">Kelas</th>
              <th className="p-5 text-center">Status</th>
            </tr>
          </thead>
          {students.length === 0 ? (
            <TableEmpty colSpan={3} title="Tidak ada yang tertinggal" description="Semua peserta sudah mengumpulkan, atau ujian ini belum punya kelas peserta." />
          ) : (
            <tbody className="divide-y divide-gray-50 text-sm text-gray-700">
              {pageRows.map((s) => (
                <tr key={s.student_id} className="hover:bg-gray-50/50">
                  <td className="p-5">
                    <p className="font-bold text-gray-900">{s.student_name}</p>
                    <p className="text-xs text-gray-400">NIS {s.student_nis}</p>
                  </td>
                  <td className="p-5 font-semibold text-gray-600">{s.class_name}</td>
                  <td className="p-5 text-center">
                    <span className={`px-2 py-1 rounded-lg text-xs font-bold ${s.status === "IN_PROGRESS" ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-600"}`}>
                      {s.status === "IN_PROGRESS" ? "Sedang mengerjakan" : "Belum mulai"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
      <TablePagination pagination={pagination} onPageChange={onPageChange} label="siswa" />
    </>
  );
}
