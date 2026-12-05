import { useEffect, useState } from "react";
import ModalShell from "@/components/ui/ModalShell";
import { getApiErrorMessage } from "@/utils/apiError";

/**
 * Modal hanya-baca untuk rekap bulanan, rapor terbit, dan arsip.
 * target: {title, description, load: () => Promise, render: (data) => elemen}
 */
export default function ReportModal({ target, onClose }) {
  // Jawaban disimpan bersama target-nya: data milik target lain tidak boleh ikut digambar
  const [result, setResult] = useState({});

  useEffect(() => {
    if (!target) return;
    let current = true;
    target.load()
      .then((res) => current && setResult({ target, data: res.data.data }))
      .catch((err) => current && setResult({ target, error: getApiErrorMessage(err, "Gagal memuat data.") }));
    return () => { current = false; };
  }, [target]);

  if (!target) return null;
  const { data, error } = result.target === target ? result : {};

  return (
    <ModalShell open maxWidth="max-w-3xl" title={target.title} description={target.description} onClose={onClose}>
      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
      {!data && !error && <p className="text-center text-sm text-gray-500 py-10">Memuat...</p>}
      {data && target.render(data)}
    </ModalShell>
  );
}
