import PublishedReportsBrowser from "@/components/report/PublishedReportsBrowser";

export default function ParentGradesPage() {
  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-black text-gray-950 tracking-tight">Perkembangan Nilai</h1>
        <p className="text-base text-gray-500 mt-1">Rekap belajar anak tiap bulan, dan rapor yang diterbitkan tiap semester.</p>
      </div>
      <PublishedReportsBrowser role="parent" />
    </div>
  );
}
