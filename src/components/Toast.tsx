import { AlertIcon, CheckIcon, XIcon } from "./Icons";

export interface ToastMessage {
  id: number;
  tone: "success" | "error";
  message: string;
}

interface ToastProps {
  toast: ToastMessage;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <div
      className={`toast toast--${toast.tone}`}
      role={toast.tone === "error" ? "alert" : "status"}
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <span className="toast__icon" aria-hidden="true">
        {toast.tone === "success" ? (
          <CheckIcon size={16} strokeWidth={2.7} />
        ) : (
          <AlertIcon size={16} />
        )}
      </span>
      <p>{toast.message}</p>
      <button
        type="button"
        className="toast__close"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        <XIcon size={16} />
      </button>
    </div>
  );
}
