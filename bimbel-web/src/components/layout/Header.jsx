import { useState } from "react";
import ProfileDropdown from "./ProfileDropdown";
import { useSidebar } from "../../context/SidebarContext";
import ThemeToggleButton from "./ThemeToggleButton";
import { useLocation } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import useAuth from "../../hooks/useAuth";

const SEGMENT_LABELS = {
  admin: "Admin",
  tentor: "Tentor",
  parent: "Orang Tua",
  student: "Siswa",
  dashboard: "Dashboard",
  schedules: "Jadwal",
  schedule: "Jadwal",
  attendances: "Absensi",
  attendance: "Absensi",
  classes: "Kelas",
  exams: "Ujian",
  exam: "Ujian",
  materials: "Materi",
  rapor: "Rapor",
  grades: "Nilai & Rapor",
  finance: "Keuangan",
  billing: "Tagihan",
  cashflow: "Arus Kas",
  expenses: "Pengeluaran",
  students: "Siswa",
  parents: "Orang Tua",
  tentors: "Tentor",
  subjects: "Mata Pelajaran",
  "education-levels": "Jenjang & Tingkat Kelas",
  modul: "Modul",
  "reschedule-requests": "Pengajuan Jadwal",
  "location-requests": "Pengajuan Lokasi",
  attandances: "Absensi",
  enrollments: "Pendaftaran Anak",
  "company-profile": "Profil Lembaga",
  locations: "Lokasi",
  users: "Pengguna",
  backups: "Backup",
  leads: "Pendaftaran Lead",
  packages: "Paket",
  banners: "Banner",
  articles: "Artikel",
  activities: "Kegiatan",
  testimonials: "Testimoni",
  faqs: "FAQ",
  profile: "Profil",
  learning: "Pembelajaran",
  honor: "Honor",
  evaluation: "Evaluasi",
};

const PORTAL_BADGES = {
  parent: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  student: "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
};

function getHeaderBreadcrumb(pathname, roleName) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return null;
  const portalKey = parts[0];
  const portal = portalKey === "admin" && roleName === "super_admin"
    ? "Super Admin"
    : (SEGMENT_LABELS[portalKey] || portalKey);
  const section = parts[1] ? (SEGMENT_LABELS[parts[1]] || parts[1].replace(/-/g, " ")) : "Dashboard";
  const badgeClass = PORTAL_BADGES[portalKey] || "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300";
  return { portal, section, badgeClass };
}


export default function AdminHeader() {
  const [isApplicationMenuOpen, setApplicationMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const breadcrumb = getHeaderBreadcrumb(pathname, user?.role?.role_name);

  const {
  toggleSidebar,
  toggleMobileSidebar,
} = useSidebar();

const handleToggle = () => {
  if (window.innerWidth >= 1024) {
    toggleSidebar();
  } else {
    toggleMobileSidebar();
  }
};

  const toggleApplicationMenu = () => {
    setApplicationMenuOpen(!isApplicationMenuOpen);
  };


  return (
    // z-30: di atas konten halaman saat scroll, di bawah sidebar (z-50) & modal
    <header className="sticky top-0 z-30 flex w-full bg-white border-gray-200  dark:border-gray-800 dark:bg-gray-900 lg:border-b">
      <div className="flex flex-col items-center justify-between grow lg:flex-row lg:px-6">
        <div className="flex items-center justify-between w-full gap-2 px-3 py-3 border-b border-gray-200 dark:border-gray-800 sm:gap-4 lg:justify-normal lg:border-b-0 lg:px-0 lg:py-4">
          <button
            type="button"
            className="flex items-center justify-center w-10 h-10 text-slate-600 border border-slate-200 rounded-lg z-99999 dark:border-gray-800 dark:text-gray-400 lg:h-11 lg:w-11 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 cursor-pointer"
            onClick={handleToggle}
            aria-label="Toggle Sidebar"
          >
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fillRule="evenodd" clipRule="evenodd"
                  d="M0.583252 1C0.583252 0.585788 0.919038 0.25 1.33325 0.25H14.6666C15.0808 0.25 15.4166 0.585786 15.4166 1C15.4166 1.41421 15.0808 1.75 14.6666 1.75L1.33325 1.75C0.919038 1.75 0.583252 1.41422 0.583252 1ZM0.583252 11C0.583252 10.5858 0.919038 10.25 1.33325 10.25L14.6666 10.25C15.0808 10.25 15.4166 10.5858 15.4166 11C15.4166 11.4142 15.0808 11.75 14.6666 11.75L1.33325 11.75C0.919038 11.75 0.583252 11.4142 0.583252 11ZM1.33325 5.25C0.919038 5.25 0.583252 5.58579 0.583252 6C0.583252 6.41421 0.919038 6.75 1.33325 6.75L7.99992 6.75C8.41413 6.75 8.74992 6.41421 8.74992 6C8.74992 5.58579 8.41413 5.25 7.99992 5.25L1.33325 5.25Z"
                  fill="currentColor"
                />
            </svg>
            {/* Cross Icon */}
          </button>

          {breadcrumb && (
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-gray-400 min-w-0">
              <span className={`px-2 py-0.5 rounded-md font-bold uppercase tracking-wider text-[10px] shrink-0 ${breadcrumb.badgeClass}`}>
                {breadcrumb.portal}
              </span>
              <span className="text-slate-300 dark:text-gray-600 shrink-0">/</span>
              <span className="text-slate-800 dark:text-gray-200 font-bold capitalize truncate">
                {breadcrumb.section}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleApplicationMenu}
            aria-label="Menu utilitas"
            aria-expanded={isApplicationMenuOpen}
            className="flex items-center justify-center w-10 h-10 text-slate-700 rounded-lg z-99999 hover:bg-slate-100 dark:text-gray-400 dark:hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 lg:hidden cursor-pointer shrink-0"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fillRule="evenodd" clipRule="evenodd"
                d="M5.99902 10.4951C6.82745 10.4951 7.49902 11.1667 7.49902 11.9951V12.0051C7.49902 12.8335 6.82745 13.5051 5.99902 13.5051C5.1706 13.5051 4.49902 12.8335 4.49902 12.0051V11.9951C4.49902 11.1667 5.1706 10.4951 5.99902 10.4951ZM17.999 10.4951C18.8275 10.4951 19.499 11.1667 19.499 11.9951V12.0051C19.499 12.8335 18.8275 13.5051 17.999 13.5051C17.1706 13.5051 16.499 12.8335 16.499 12.0051V11.9951C16.499 11.1667 17.1706 10.4951 17.999 10.4951ZM13.499 11.9951C13.499 11.1667 12.8275 10.4951 11.999 10.4951C11.1706 10.4951 10.499 11.1667 10.499 11.9951V12.0051C10.499 12.8335 11.1706 13.5051 11.999 13.5051C12.8275 13.5051 13.499 12.8335 13.499 12.0051V11.9951Z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>
        <div
          className={`${
            isApplicationMenuOpen ? "flex" : "hidden"
          } items-center justify-between w-full gap-4 px-5 py-4 lg:flex shadow-theme-md lg:justify-end lg:px-0 lg:shadow-none`}
        >
          <div className="flex items-center gap-2 2xsm:gap-3">
            {/* <!-- Dark Mode Toggler --> */}
            <ThemeToggleButton />
            {/* <!-- Dark Mode Toggler --> */}
            {/* <!-- Notification Menu Area --> */}
            <NotificationBell />
          </div>
          {/* <!-- User Area --> */}
          <ProfileDropdown />
        </div>
      </div>
    </header>
  );
};
