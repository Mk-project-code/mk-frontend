import { CheckCircle2, XCircle, X } from "lucide-react";

// Single toast row - lib/ToastContext.js renders one of these per active
// toast in its stack. Kept dumb/presentational on purpose so the stack
// itself owns timing/dismissal.
export default function Toast({ variant = "success", children, onDismiss }) {
  const Icon = variant === "error" ? XCircle : CheckCircle2;
  return (
    <div className={`mk-toast mk-toast-${variant}`} role="status">
      <Icon size={16} strokeWidth={2.5} />
      <span>{children}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="mk-toast-close">
        <X size={13} strokeWidth={2.5} />
      </button>
    </div>
  );
}
