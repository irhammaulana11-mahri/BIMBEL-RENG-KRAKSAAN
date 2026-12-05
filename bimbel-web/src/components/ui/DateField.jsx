import DatePicker from "react-datepicker";
import { id as localeId } from "date-fns/locale/id";
import { Calendar } from "lucide-react";
import { fromIsoDate, toIsoDate } from "@/utils/date";
import "react-datepicker/dist/react-datepicker.css";

/**
 * Pemilih tanggal berbahasa Indonesia. Nilai masuk & keluar berupa "YYYY-MM-DD".
 * Bulan dan tahun dipilih dari dropdown agar tanggal lampau (mis. lahir) cepat dicapai.
 */
export default function DateField({ value, onChange, className = "", minDate, maxDate, ...props }) {
  return (
    <div className="relative">
      <DatePicker
        {...props}
        selected={fromIsoDate(value)}
        onChange={(date) => onChange(toIsoDate(date))}
        locale={localeId}
        dateFormat="dd/MM/yyyy"
        placeholderText="HH/BB/TTTT"
        minDate={minDate}
        maxDate={maxDate}
        showMonthDropdown
        showYearDropdown
        dropdownMode="select"
        autoComplete="off"
        wrapperClassName="w-full"
        // Dirender di body agar tidak terpotong modal/drawer yang bisa digulir
        portalId="datepicker-portal"
        popperClassName="!z-[10000]"
        className={`${className} w-full pr-10`}
      />
      <Calendar size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
    </div>
  );
}
