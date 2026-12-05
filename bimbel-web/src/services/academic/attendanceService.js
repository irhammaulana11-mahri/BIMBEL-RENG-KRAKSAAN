import api from "@/api/axios";

export const getStudentAttendanceForm = (sessionId) => {
    return api.get(`/admin/attendances/sessions/${sessionId}/students`);
};

export const saveStudentAttendance = (sessionId, data) => {
    return api.post(`/admin/attendances/sessions/${sessionId}/students`, data);
};

// Daftar sesi beserta absensi tentor & siswa; needs = jumlah sesi yang perlu tindakan
export const getAttendanceSessions = (params) => api.get("/admin/attendances/sessions", { params });

export const completeSession = (sessionId, reason) => api.post(`/admin/attendances/sessions/${sessionId}/complete`, { reason });

// Koreksi / input manual absensi tentor pada sesi
export const saveTentorAttendance = (sessionId, data) => {
    return api.put(`/admin/attendances/sessions/${sessionId}/tentor`, data);
};

// Koreksi absensi yang terkunci tagihan/payroll
export const requestAttendanceCorrection = (sessionId, data) => api.post(`/admin/attendances/sessions/${sessionId}/corrections`, data);
export const getAttendanceCorrections = (params = {}) => api.get("/admin/attendances/corrections", { params });
// data: FormData (bukti refund opsional)
export const approveAttendanceCorrection = (id, data) => api.post(`/admin/attendances/corrections/${id}/approve`, data, { headers: { "Content-Type": "multipart/form-data" } });
export const rejectAttendanceCorrection = (id, note) => api.patch(`/admin/attendances/corrections/${id}/reject`, { note });
