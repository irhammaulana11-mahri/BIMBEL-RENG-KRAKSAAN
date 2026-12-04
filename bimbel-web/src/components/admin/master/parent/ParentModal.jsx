import { Edit } from "lucide-react";
import ModalShell from "../../../ui/ModalShell";
import Button from "../../../ui/Button";
import ParentForm from "./ParentForm";

const FORM_ID = "parent-edit-form";

export default function ParentModal({ open, onClose, data, onSubmit, loading, errors }) {
  if (!open || !data) return null;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-4xl"
      icon={Edit}
      iconClass="bg-amber-50 text-amber-600"
      title="Ubah Data Orang Tua / Wali"
      description={[data.full_name, data.user?.email].filter(Boolean).join(" · ")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button type="submit" form={FORM_ID} loading={loading}>Simpan Perubahan</Button>
        </>
      }
    >
      <ParentForm key={data.id} id={FORM_ID} initialData={data} errors={errors} onSubmit={onSubmit} />
    </ModalShell>
  );
}
