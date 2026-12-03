import { lazyElement } from "./lazyRoute";

export const parentRoutes = [
  { path: "dashboard", element: lazyElement(() => import("../pages/parent/DashboardPage")) },
  { path: "exam", element: lazyElement(() => import("../pages/parent/ExamPage")) },
  { path: "schedule", element: lazyElement(() => import("../pages/parent/SchedulePage")) },
  { path: "finance", element: lazyElement(() => import("../pages/parent/FinancePage")) },
  { path: "billing", element: lazyElement(() => import("../pages/parent/BillingPage")) },
  { path: "grades", element: lazyElement(() => import("../pages/parent/GradesPage")) },
  { path: "profile", element: lazyElement(() => import("../pages/parent/ProfilePage")) },
];
