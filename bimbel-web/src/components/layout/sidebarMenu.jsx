import { NavLink } from "react-router-dom";
import { useSidebar } from "../../context/SidebarContext";

export default function SidebarMenu({ to, label, icon }) {
  const { isExpanded, isMobileOpen, toggleMobileSidebar } = useSidebar();

  return (
    <NavLink
      to={to}
      title={!isExpanded ? label : undefined}
      onClick={() => {
        if (isMobileOpen) toggleMobileSidebar();
      }}
      className={({ isActive }) => `
        flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200
        ${!isExpanded ? "justify-center" : ""}
        ${
          isActive
            ? "bg-brand-50 text-brand-600 font-bold border border-brand-100 shadow-2xs"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-950 border border-transparent"
        }
      `}
    >
      {/* Icon Wrapper */}
      <div className="shrink-0 flex items-center justify-center">
        {icon}
      </div>

      {/* Teks Label Hanya Tampil Jika Sidebar Melebar */}
      {isExpanded && (
        <span className="truncate tracking-wide animate-in fade-in duration-150">
          {label}
        </span>
      )}
    </NavLink>
  );
}
