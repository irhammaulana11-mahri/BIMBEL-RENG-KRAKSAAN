import { useCallback, useState } from "react";

export function useToast() {
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const showSuccess = useCallback((message) => {
    setToast({ show: true, message, type: "success" });
  }, []);

  const showError = useCallback((message) => {
    setToast({ show: true, message, type: "error" });
  }, []);

  const hideToast = useCallback(() => {
    setToast({ show: false, message: "", type: "success" });
  }, []);

  return { toast, showSuccess, showError, hideToast };
}