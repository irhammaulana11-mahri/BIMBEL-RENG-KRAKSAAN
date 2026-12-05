import DatePicker from "react-datepicker";
import { id as localeId } from "date-fns/locale/id";
import { Calendar } from "lucide-react";
import { fromYm, toYm } from "@/utils/date";
import "react-datepicker/dist/react-datepicker.css";

/** Pemilih bulan berbahasa Indonesia. Nilai masuk & keluar "YYYY-MM"; tidak bisa dikosongkan. */
export default function MonthField({ value, onChange, className = "", ...props }) {
  return (
    <div className="relative" spellCheck={false}>
      <DatePicker
        {...props}
        selected={fromYm(value)}
        onChange={(date) => date && onChange(toYm(date))}
        locale={localeId}
        showMonthYearPicker
        dateFormat="MMMM yyyy"
        autoComplete="off"
        wrapperClassName="w-full"
        portalId="datepicker-portal"
        popperClassName="!z-[10000]"
        className={`${className} w-full pr-9`}
      />
      <Calendar size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
    </div>
  );
}
