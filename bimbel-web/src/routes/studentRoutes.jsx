import { lazyElement } from "./lazyRoute";

export const studentRoutes = [
  { path: "dashboard", element: lazyElement(() => import("../pages/student/StudentDashboardPage")) },
  { path: "exams", element: lazyElement(() => import("../pages/student/StudentExamPage")) },
  { path: "exams/:resultId", element: lazyElement(() => import("../pages/student/StudentExamAttemptPage")) },
  { path: "reports", element: lazyElement(() => import("../pages/student/StudentReportPage")) },
  { path: "learning", element: lazyElement(() => import("../pages/student/StudentLearningPage")) },
  { path: "materials", element: lazyElement(() => import("../pages/student/StudentMaterialPage")) },
  { path: "profile", element: lazyElement(() => import("../pages/student/StudentProfilePage")) },
];
