import {
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  variant?: "sheet" | "center";
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  labelledBy,
  variant = "center",
  initialFocusRef,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    if (initialFocusRef?.current) {
      initialFocusRef.current.focus({ preventScroll: true });
    }

    const handleCancel = (event: Event) => {
      event.preventDefault();
      onCloseRef.current();
    };

    const handleClick = (event: MouseEvent) => {
      if (event.target === dialog) onCloseRef.current();
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("click", handleClick);

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("click", handleClick);
      if (dialog.open) dialog.close();
      root.style.overflow = previousOverflow;
    };
  }, [open, initialFocusRef]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className={`modal modal--${variant}`}
      aria-labelledby={labelledBy}
    >
      <div className="modal__panel">{children}</div>
    </dialog>
  );
}
