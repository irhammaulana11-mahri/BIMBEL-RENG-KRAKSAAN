import { lazyElement } from "./lazyRoute";

export const tentorRoutes = [
  { path: "dashboard", element: lazyElement(() => import("../pages/tentor/DashboardTentor")) },
  { path: "schedules", element: lazyElement(() => import("../pages/tentor/TentorSchedulePage")) },
  { path: "sessions", children: [{ path: ":id/workspace", element: lazyElement(() => import("../components/tentor/TentorSessionWorkspacePage")) }] },
  { path: "students", element: lazyElement(() => import("../pages/tentor/TentorStudentPage")) },
  { path: "attendances", element: lazyElement(() => import("../pages/tentor/TentorAttendancePage")) },
  { path: "evaluations", element: lazyElement(() => import("../pages/tentor/TentorEvaluationPage")) },
  { path: "honor", element: lazyElement(() => import("../pages/tentor/TentorHonorPage")) },
  { path: "progress", element: lazyElement(() => import("../pages/tentor/TentorProgressNotePage")) },
  { path: "profile", element: lazyElement(() => import("../pages/tentor/TentorProfilePage")) },
];
