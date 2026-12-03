import PropTypes from "prop-types";
import { RefreshCw } from "lucide-react";

export default function RefreshButton({
  onClick,
  loading = false,
  disabled = false,
  className = "",
  title = "Muat ulang data",
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 transition-colors shadow-2xs cursor-pointer ${className}`}
    >
      <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? "animate-spin" : ""}`} />
      <span>Refresh</span>
    </button>
  );
}

RefreshButton.propTypes = {
  onClick: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  disabled: PropTypes.bool,
  className: PropTypes.string,
  title: PropTypes.string,
};
