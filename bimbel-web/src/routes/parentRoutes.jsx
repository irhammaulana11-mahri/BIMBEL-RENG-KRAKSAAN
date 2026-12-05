import { Navigate } from "react-router-dom";
import { lazyElement } from "./lazyRoute";

export const parentRoutes = [
  { path: "dashboard", element: lazyElement(() => import("../pages/parent/DashboardPage")) },
  { path: "exam", element: lazyElement(() => import("../pages/parent/ExamPage")) },
  { path: "schedule", element: lazyElement(() => import("../pages/parent/SchedulePage")) },
  // Menu Keuangan digabung ke Tagihan; alamat lama tetap sampai ke riwayat
  { path: "finance", element: <Navigate to="/parent/billing?tab=history" replace /> },
  { path: "billing", element: lazyElement(() => import("../pages/parent/BillingPage")) },
  { path: "grades", element: lazyElement(() => import("../pages/parent/GradesPage")) },
  { path: "profile", element: lazyElement(() => import("../pages/parent/ProfilePage")) },
];
