import DatePicker from "react-datepicker";
import { id as localeId } from "date-fns/locale/id";
import { Clock } from "lucide-react";
import { fromHm, toHm } from "@/utils/date";
import "react-datepicker/dist/react-datepicker.css";

/**
 * Pemilih jam 24 jam: pilih dari daftar per 15 menit atau ketik HH:MM. Nilai masuk & keluar "HH:MM".
 * Input jam bawaan browser tidak dipakai karena AM/PM-nya mengikuti pengaturan perangkat.
 */
export default function TimeField({ value, onChange, className = "", ...props }) {
  return (
    <div className="relative">
      <DatePicker
        {...props}
        selected={fromHm(value)}
        onChange={(date) => onChange(toHm(date))}
        locale={localeId}
        showTimeSelect
        showTimeSelectOnly
        timeIntervals={15}
        timeCaption="Jam"
        timeFormat="HH:mm"
        dateFormat="HH:mm"
        // Hanya HH:MM lengkap yang diterima, agar ketikan setengah jadi tidak ditafsirkan
        strictParsing
        placeholderText="JJ:MM"
        autoComplete="off"
        wrapperClassName="w-full"
        portalId="datepicker-portal"
        popperClassName="!z-[10000]"
        className={`${className} w-full pr-9`}
      />
      <Clock size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
    </div>
  );
}
