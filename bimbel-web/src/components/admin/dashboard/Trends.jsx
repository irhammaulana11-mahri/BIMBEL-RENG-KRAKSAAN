import Panel from "@/components/ui/DashboardPanel";
import { shortRupiah } from "@/utils/dashboard";
import { formatPercent } from "@/services/academic/progressReportService";
import MonthlyBars from "./MonthlyBars";

const BLUE = "#2a78d6";
const ORANGE = "#eb6834";
const CLASS_LIMIT = 6;

const Empty = ({ children }) => <p className="py-12 text-center text-sm text-slate-500">{children}</p>;

/** Perkembangan usaha: uang, siswa baru, dan kehadiran per kelas. */
export default function Trends({ finance, students, classes }) {
  const hasMoney = finance.some((m) => m.income > 0 || m.out > 0);
  const hasStudents = students.some((m) => m.total > 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
      <Panel title="Uang masuk & keluar" link={{ to: "/admin/cashflow", label: "Arus kas" }} tone="indigo">
        {!hasMoney ? <Empty>Belum ada transaksi.</Empty> : (
          <MonthlyBars
            caption="Uang masuk dan keluar per bulan"
            labels={finance.map((m) => m.label)}
            series={[
              { name: "Masuk", color: BLUE, values: finance.map((m) => m.income) },
              { name: "Keluar", color: ORANGE, values: finance.map((m) => m.out) },
            ]}
            format={shortRupiah}
          />
        )}
      </Panel>

      <Panel title="Siswa baru" link={{ to: "/admin/students", label: "Siswa" }} tone="blue">
        {!hasStudents ? <Empty>Belum ada siswa baru.</Empty> : (
          <MonthlyBars
            caption="Siswa baru per bulan"
            labels={students.map((m) => m.label)}
            series={[{ name: "Siswa baru", color: BLUE, values: students.map((m) => m.total) }]}
          />
        )}
      </Panel>

      <Panel title="Kehadiran per kelas" link={{ to: "/admin/attandances", label: "Absensi" }} tone="emerald">
        {classes.length === 0 ? <Empty>Belum ada absensi 30 hari terakhir.</Empty> : (
          <ul className="space-y-3">
            {classes.slice(0, CLASS_LIMIT).map((c) => (
              <li key={c.class_name} title={`${c.recorded} absensi tercatat`}>
                <div className="flex justify-between gap-3 text-xs"><span className="font-semibold text-slate-700 truncate">{c.class_name}</span><span className="font-bold text-slate-900">{formatPercent(c.percentage)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${c.percentage}%`, background: BLUE }} /></div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-slate-500">
          30 hari terakhir, terendah di atas. Sesi belum dicatat tidak dihitung.
          {classes.length > CLASS_LIMIT && ` ${classes.length - CLASS_LIMIT} kelas lain tidak ditampilkan.`}
        </p>
      </Panel>
    </div>
  );
}
