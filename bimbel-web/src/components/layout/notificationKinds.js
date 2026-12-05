import { AlertTriangle, Ban, Banknote, CalendarCheck, CalendarClock, CalendarX, CheckCircle2, Clock, FileText, MapPin, Receipt, Undo2, Upload, UserCheck, UserX, XCircle } from "lucide-react";

/** Ikon dan warna tiap jenis notifikasi; sama artinya dengan widgets/notifications.dart di Android. */
export const NOTIFICATION_KINDS = {
  registration_approved: { icon: UserCheck, cls: "bg-emerald-50 text-emerald-600" },
  registration_rejected: { icon: UserX, cls: "bg-rose-50 text-rose-600" },
  session_cancelled: { icon: CalendarX, cls: "bg-rose-50 text-rose-600" },
  session_moved: { icon: CalendarClock, cls: "bg-amber-50 text-amber-600" },
  reschedule_requested: { icon: CalendarClock, cls: "bg-blue-50 text-blue-600" },
  location_requested: { icon: MapPin, cls: "bg-blue-50 text-blue-600" },
  request_approved: { icon: CalendarCheck, cls: "bg-emerald-50 text-emerald-600" },
  request_rejected: { icon: CalendarX, cls: "bg-rose-50 text-rose-600" },
  report_published: { icon: FileText, cls: "bg-emerald-50 text-emerald-600" },
  invoice_issued: { icon: Receipt, cls: "bg-blue-50 text-blue-600" },
  invoice_due_soon: { icon: Clock, cls: "bg-amber-50 text-amber-600" },
  invoice_overdue: { icon: AlertTriangle, cls: "bg-rose-50 text-rose-600" },
  invoice_cancelled: { icon: Ban, cls: "bg-slate-100 text-slate-600" },
  payment_submitted: { icon: Upload, cls: "bg-blue-50 text-blue-600" },
  payment_approved: { icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-600" },
  payment_recorded: { icon: Banknote, cls: "bg-emerald-50 text-emerald-600" },
  payment_rejected: { icon: XCircle, cls: "bg-rose-50 text-rose-600" },
  payment_reversed: { icon: Undo2, cls: "bg-amber-50 text-amber-600" },
};
