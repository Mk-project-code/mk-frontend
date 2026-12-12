import { createContext, useCallback, useContext, useState } from "react";
import Toast from "@/components/Toast";

// A single, shared feedback surface for success/error confirmations -
// previously every page that needed one either showed nothing at all
// (add-to-cart's .catch(() => {}) call sites) or hand-rolled its own
// inline, non-dismissible, non-aria-live "toast" (account/orders.js,
// account/rewards.js each had a slightly different copy of the same
// useState+setTimeout pattern). Mounted once in _app.js, above every
// context that needs to raise one (CartContext, account pages).
const ToastContext = createContext(null);

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, { variant = "success", duration = 3500 } = {}) => {
      const id = nextId++;
      setToasts((prev) => [...prev, { id, message, variant }]);
      if (duration) setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      {/* aria-live="polite" + role="status" on each toast (see Toast.jsx)
          announces new toasts to screen readers without stealing focus. */}
      <div className="mk-toast-stack">
        {toasts.map((t) => (
          <Toast key={t.id} variant={t.variant} onDismiss={() => dismiss(t.id)}>
            {t.message}
          </Toast>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
