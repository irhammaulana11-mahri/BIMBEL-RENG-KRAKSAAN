import { useState } from "react";
import { Edit, MapPin } from "lucide-react";
import ModalShell from "../../../ui/ModalShell";
import Button from "../../../ui/Button";
import LocationPicker from "../../../ui/LocationPicker";
import { toLocationForm } from "@/utils/location";

const FORM_ID = "location-form";
const RADIUS_PRESETS = [
  ["50", "Ruang kecil"],
  ["100", "Kantor"],
  ["150", "Gedung besar"],
];
const LABEL = "text-[11px] font-bold text-gray-700 uppercase tracking-wider";
const INPUT = "w-full mt-1 rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 focus:outline-none focus:border-blue-500";
const border = (error) => `${INPUT} ${error ? "border-rose-400" : "border-gray-200"}`;

/** Form tambah/ubah lokasi: data di kiri, peta di kanan, tombol simpan selalu terlihat. */
export default function LocationModal({ open, onClose, data, onSubmit, loading, errors }) {
  if (!open) return null;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-4xl"
      icon={data ? Edit : MapPin}
      iconClass={data ? "bg-amber-50 text-amber-600" : undefined}
      title={data ? "Ubah Lokasi" : "Tambah Lokasi Baru"}
      description={data ? `${data.code} · ${data.location_name}` : "Titik di peta menjadi pusat radius absen GPS tentor."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button type="submit" form={FORM_ID} loading={loading}>{data ? "Simpan Perubahan" : "Simpan Lokasi"}</Button>
        </>
      }
    >
      <LocationForm key={data?.id ?? "baru"} data={data} errors={errors} onSubmit={onSubmit} />
    </ModalShell>
  );
}

function LocationForm({ data, errors = {}, onSubmit }) {
  const [form, setForm] = useState(() => toLocationForm(data));
  const set = (values) => setForm((prev) => ({ ...prev, ...values }));
  const field = (name) => ({
    value: form[name],
    onChange: (e) => set({ [name]: e.target.value }),
    "aria-invalid": Boolean(errors[name]),
    className: border(errors[name]),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className={LABEL}>Kode</span>
            <input {...field("code")} maxLength={20} placeholder="LOC001" />
          </label>
          <label className="block col-span-2">
            <span className={LABEL}>Nama Lokasi</span>
            <input {...field("location_name")} maxLength={150} placeholder="Contoh: Bimbel Cabang Kraksaan" />
          </label>
        </div>
        <ErrorText>{errors.code}</ErrorText>
        <ErrorText>{errors.location_name}</ErrorText>

        <label className="block">
          <span className={LABEL}>Alamat Lengkap</span>
          <textarea {...field("address")} rows={3} placeholder="Jl. Raya Kraksaan No. 12..." />
          <ErrorText>{errors.address}</ErrorText>
        </label>

        <div>
          <label className="block">
            <span className={LABEL}>Radius Absen (meter)</span>
            <input {...field("radius_meter")} type="number" min={5} max={1000} />
          </label>
          <div className="grid grid-cols-3 gap-2 mt-2">
            {RADIUS_PRESETS.map(([value, hint]) => (
              <button
                key={value}
                type="button"
                onClick={() => set({ radius_meter: value })}
                aria-pressed={form.radius_meter === value}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  form.radius_meter === value ? "bg-blue-50 border-blue-300 text-blue-700" : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {value} m · {hint}
              </button>
            ))}
          </div>
          <ErrorText>{errors.radius_meter}</ErrorText>
        </div>

        <label className="block">
          <span className={LABEL}>Patokan / Catatan (opsional)</span>
          <input {...field("description")} maxLength={150} placeholder="Patokan bangunan..." />
          <ErrorText>{errors.description}</ErrorText>
        </label>

        <label className="flex items-center gap-2 pt-1 text-sm font-semibold text-gray-800 cursor-pointer">
          <input type="checkbox" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} className="h-4 w-4 accent-blue-600" />
          Aktif, bisa dipilih di jadwal
        </label>
      </div>

      <div>
        <LocationPicker value={form} onChange={set} radius={Number(form.radius_meter) > 0 ? form.radius_meter : 0} height={300} />
        <ErrorText>{errors.latitude}</ErrorText>
        <ErrorText>{errors.longitude}</ErrorText>
      </div>
    </form>
  );
}

function ErrorText({ children }) {
  return children ? <p className="text-xs font-semibold text-rose-600 mt-1">{children}</p> : null;
}
