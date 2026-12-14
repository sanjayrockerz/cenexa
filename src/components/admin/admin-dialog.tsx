"use client";

import { useEffect, useRef, type ReactNode } from "react";

type AdminDialogSize = "small" | "medium" | "large";

interface AdminDialogProps {
  open: boolean;
  onClose: () => void;
  size?: AdminDialogSize;
  label: string;
  children: ReactNode;
  className?: string;
}

/** Native modal dialog with built-in focus containment, Escape handling and scroll lock. */
export function AdminDialog({ open, onClose, size = "medium", label, children, className = "" }: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      className={`admin-dialog admin-dialog--${size}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialogRef.current) onClose(); }}
      onClose={onClose}
    >
      <div className={`admin-dialog__panel ${className}`}>{children}</div>
    </dialog>
  );
}
