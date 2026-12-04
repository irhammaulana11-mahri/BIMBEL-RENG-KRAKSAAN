const TONES = {
  blue: "bg-blue-50 text-blue-600",
  amber: "bg-amber-50 text-amber-600",
  emerald: "bg-emerald-50 text-emerald-600",
};

/** Kotak ikon di sebelah judul jendela isian. */
export default function ModalIcon({ icon: Icon, tone = "blue" }) {
  return (
    <span className={`inline-flex shrink-0 rounded-xl p-2.5 ${TONES[tone]}`} aria-hidden="true">
      <Icon className="h-5 w-5" />
    </span>
  );
}
