import { createBrowserRouter } from "react-router-dom";
import { publicRoutes } from "./publicRoutes";
import { adminRoutes } from "./adminRoutes";
import { parentRoutes } from "./parentRoutes";
import { tentorRoutes } from "./tentorRoutes";
import { studentRoutes } from "./studentRoutes";
import ProtectedRoute from "./ProtectedRoute";
import PublicLayout from "../layouts/PublicLayout";
import { lazyElement } from "./lazyRoute";

export const router = createBrowserRouter([
  { path: "/", element: <PublicLayout />, children: publicRoutes },
  { path: "/login", element: lazyElement(() => import("../pages/auth/LoginPage")) },
  {
    path: "/admin",
    element: (
      <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
        {lazyElement(() => import("../layouts/AdminLayout"))}
      </ProtectedRoute>
    ),
    children: adminRoutes,
  },
  {
    path: "/parent",
    element: (
      <ProtectedRoute allowedRoles={["orang_tua"]}>
        {lazyElement(() => import("../layouts/ParentsLayout"))}
      </ProtectedRoute>
    ),
    children: parentRoutes,
  },
  {
    path: "/tentor",
    element: (
      <ProtectedRoute allowedRoles={["tentor"]}>
        {lazyElement(() => import("../layouts/TentorsLayout"))}
      </ProtectedRoute>
    ),
    children: tentorRoutes,
  },
  {
    path: "/student",
    element: (
      <ProtectedRoute allowedRoles={["siswa"]}>
        {lazyElement(() => import("../layouts/StudentsLayout"))}
      </ProtectedRoute>
    ),
    children: studentRoutes,
  },
  {
    path: "/preview/document",
    element: (
      <ProtectedRoute>
        {lazyElement(() => import("../components/ui/SecureDocumentViewer"))}
      </ProtectedRoute>
    ),
  },
  { path: "*", element: lazyElement(() => import("../pages/public/NotFoundPage")) },
]);
