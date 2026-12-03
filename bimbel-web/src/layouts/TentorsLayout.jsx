import { Outlet } from "react-router-dom";
import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import UniversalSidebar from "../components/layout/Sidebar";
import Header from "../components/layout/Header";
import Backdrop from "./Backdrop";

function TentorContent() {
  const { isExpanded } = useSidebar();

  return (
    <>
      {/* Cukup kirimkan properti role="tentor" */}
      <UniversalSidebar role="tentor" />
      <Backdrop />
      <div className={`flex flex-col min-h-screen transition-all duration-300 ${isExpanded ? "lg:ml-72" : "lg:ml-20"}`}>
        <Header />
        {/* Konten tentor menggunakan latar belakang bersih slate-50 */}
        <main className="app-main flex-1 p-4 sm:p-6 overflow-y-auto bg-slate-50">
          <Outlet />
        </main>
      </div>
    </>
  );
}

export default function TentorLayout() {
  return (
    <SidebarProvider>
      <div className="app-shell min-h-screen bg-slate-50">
        <TentorContent />
      </div>
    </SidebarProvider>
  );
}