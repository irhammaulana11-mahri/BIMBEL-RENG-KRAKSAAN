import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { filterOptions } from "@/utils/options";

/**
 * Dropdown dengan pencarian: ketik untuk menyaring, panah + Enter atau klik untuk memilih.
 * Saat tertutup, input berisi label pilihan sehingga validasi `required` bawaan form tetap berlaku.
 */
export default function SearchSelect({ id, value, onChange, options, placeholder, required = false, className = "" }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  const shown = filterOptions(options, query);

  const show = () => {
    if (open) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pick = (option) => {
    onChange(option.value);
    setOpen(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => Math.min(Math.max(i + step, 0), Math.max(shown.length - 1, 0)));
    } else if (e.key === "Enter" && open) {
      e.preventDefault(); // jangan mengirim form saat sedang memilih
      if (shown[active]) pick(shown[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        required={required}
        value={open ? query : selected?.label ?? ""}
        placeholder={open ? "Ketik untuk mencari..." : placeholder}
        onFocus={show}
        onClick={show}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          setOpen(true);
          setQuery(e.target.value);
          setActive(0);
        }}
        className={`${className} pr-9`}
      />
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
        >
          {shown.length === 0 && <li className="px-3.5 py-2 text-sm text-gray-400">Tidak ada yang cocok</li>}
          {shown.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={option.value === value}
              ref={index === active ? (node) => node?.scrollIntoView({ block: "nearest" }) : null}
              // mousedown, bukan click: agar terpilih sebelum input kehilangan fokus
              onMouseDown={(e) => {
                e.preventDefault();
                pick(option);
              }}
              onMouseEnter={() => setActive(index)}
              className={`cursor-pointer px-3.5 py-2 text-sm ${index === active ? "bg-slate-100" : ""} ${
                option.value === value ? "font-bold text-blue-600" : "font-medium text-gray-800"
              }`}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
