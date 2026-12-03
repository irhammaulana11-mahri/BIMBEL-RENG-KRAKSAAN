import { useState } from "react";
import StudentAttendanceTab from "../../../components/admin/academic/attendance/StudentAttendanceTab";
import TentorAttendanceTab from "../../../components/admin/academic/attendance/TentorAttendanceTab";
import AttendanceCorrectionTab from "../../../components/admin/academic/attendance/AttendanceCorrectionTab";
import PageHeader from "../../../components/ui/PageHeader";

export default function AttendancePage() {
  const [activeTab, setActiveTab] = useState("siswa");

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Manajemen Absensi"
        description="Monitor kehadiran siswa & tentor berdasarkan sesi KBM aktual."
      />

      <div className="flex overflow-x-auto border-b border-slate-200">
        <button
          onClick={() => setActiveTab("siswa")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "siswa" ? "border-brand-500 text-brand-600" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Absensi Siswa
        </button>
        <button
          onClick={() => setActiveTab("tentor")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "tentor" ? "border-brand-500 text-brand-600" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Absensi Tentor
        </button>
        <button
          onClick={() => setActiveTab("koreksi")}
          className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "koreksi" ? "border-brand-500 text-brand-600" : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Koreksi Absensi
        </button>
      </div>

      {activeTab === "siswa" ? <StudentAttendanceTab /> : activeTab === "tentor" ? <TentorAttendanceTab /> : <AttendanceCorrectionTab />}
    </div>
  );
}