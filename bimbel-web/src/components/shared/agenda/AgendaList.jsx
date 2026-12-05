import { EmptyState, ErrorState } from "@/components/ui/StateViews";
import { dayHeading } from "@/utils/agenda";
import { dateOffset } from "@/services/parent/parentService";

const EMPTY_TEXT = {
  upcoming: "Tidak ada sesi dalam 30 hari ke depan.",
  history: "Tidak ada sesi dalam 30 hari terakhir.",
  month: "Tidak ada sesi pada bulan ini.",
};

/** Daftar sesi per hari. days: hasil groupByDay. */
export default function AgendaList({ tab, days, loading, error, onRetry, renderRow, emptyTitle = "Belum ada sesi" }) {
  if (loading) {
    return (
      <div className="space-y-3 animate-pulse">
        {[...Array(4)].map((_, i) => <div key={i} className="h-20 rounded-2xl bg-slate-100" />)}
      </div>
    );
  }
  // Gagal memuat bukan berarti tidak ada jadwal
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (!days.length) return <EmptyState card title={emptyTitle} description={EMPTY_TEXT[tab]} />;

  const today = dateOffset(0);
  return (
    <div className="space-y-5">
      {days.map(([date, items]) => (
        <section key={date}>
          <h2 className={`text-xs font-black uppercase tracking-wider mb-2 ${date === today ? "text-blue-600" : "text-gray-500"}`}>{dayHeading(date, today)}</h2>
          <div className="space-y-3">{items.map(renderRow)}</div>
        </section>
      ))}
    </div>
  );
}
