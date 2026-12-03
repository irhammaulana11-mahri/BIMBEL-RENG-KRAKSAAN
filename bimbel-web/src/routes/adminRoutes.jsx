import RequireRole from "./RequireRole";
import { lazyElement } from "./lazyRoute";

export const adminRoutes = [
  { path: "dashboard", element: lazyElement(() => import("../pages/admin/DashboardPage")) },
  { path: "company-profile", element: lazyElement(() => import("../pages/admin/website/CompanyProfilePage")) },
  { path: "banners", element: lazyElement(() => import("../pages/admin/website/BannerPage")) },
  { path: "packages", element: lazyElement(() => import("../pages/admin/website/PackagePage")) },
  { path: "activities", element: lazyElement(() => import("../pages/admin/website/ActivityPage")) },
  { path: "articles", element: lazyElement(() => import("../pages/admin/website/ArticlePage")) },
  { path: "testimonials", element: lazyElement(() => import("../pages/admin/website/TestimonialPage")) },
  { path: "faqs", element: lazyElement(() => import("../pages/admin/website/FaqPage")) },
  { path: "leads", element: lazyElement(() => import("../pages/admin/website/LeadPage")) },
  { path: "parents", element: lazyElement(() => import("../pages/admin/master/ParentPage")) },
  { path: "students", element: lazyElement(() => import("../pages/admin/master/StundentPage")) },
  { path: "tentors", element: lazyElement(() => import("../pages/admin/master/TentorPage")) },
  { path: "subjects", element: lazyElement(() => import("../pages/admin/master/SubjectPage")) },
  { path: "education-levels", element: lazyElement(() => import("../pages/admin/master/EducationLevelPage")) },
  { path: "locations", element: lazyElement(() => import("../pages/admin/academic/LocationPage")) },
  { path: "classes", element: lazyElement(() => import("../pages/admin/academic/ClassPage")) },
  { path: "schedules", element: lazyElement(() => import("../pages/admin/academic/SchedulePage")) },
  { path: "attandances", element: lazyElement(() => import("../pages/admin/academic/AttendancePage")) },
  { path: "exam", element: lazyElement(() => import("../pages/admin/academic/ExamPage")) },
  { path: "finance", element: lazyElement(() => import("../pages/admin/finance/FinancePage")) },
  { path: "rapor", element: lazyElement(() => import("../pages/admin/academic/ProgressReportPage")) },
  { path: "reschedule-requests", element: lazyElement(() => import("../pages/admin/academic/RescheduleRequestPage")) },
  { path: "location-requests", element: lazyElement(() => import("../pages/admin/academic/LocationRequestPage")) },
  { path: "enrollments", element: lazyElement(() => import("../pages/admin/academic/StudentRegistrationPage")) },
  { path: "users", element: lazyElement(() => import("../pages/admin/settings/UserPage")) },
  {
    path: "backups",
    element: (
      <RequireRole roles={["super_admin"]}>
        {lazyElement(() => import("../pages/admin/settings/BackupPage"))}
      </RequireRole>
    ),
  },
  { path: "modul", element: lazyElement(() => import("../pages/admin/academic/LearningMaterialPage")) },
  { path: "cashflow", element: lazyElement(() => import("../pages/admin/finance/OperationalExpensePage")) },
  { path: "students", children: [{ path: "new", element: lazyElement(() => import("../pages/admin/master/StudentCreatePage")) }] },
  { path: "tentors", children: [{ path: "new", element: lazyElement(() => import("../pages/admin/master/TentorCreatePage")) }] },
  { path: "classes", children: [{ path: "new", element: lazyElement(() => import("../pages/admin/academic/ClassCreatePage")) }] },
];
