import ModalIcon from "./ModalIcon";

/**
 * Header halaman standar: Title -> Deskripsi -> Primary Action / Slot Kanan.
 */
export default function PageHeader({ title, description, icon, actions, action, className = "" }) {
  const rightSlot = actions || action;
  return (
    <div className={`flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${className}`}>
      <div className="flex items-start gap-3">
        {icon && <ModalIcon icon={icon} />}
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">
            {title}
          </h1>
          {description && (
            <p className="text-sm sm:text-base text-gray-500 mt-1 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}
