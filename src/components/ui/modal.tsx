"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/65 px-3 py-4 backdrop-blur-sm sm:items-center sm:px-4 sm:py-[6vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          "relative w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-[#0c0f16] shadow-[0_30px_100px_-20px_rgba(0,0,0,0.9)]",
          className,
        )}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-brand/[0.06] to-transparent" />
        {(title || description) && (
          <div className="relative flex items-start justify-between gap-4 border-b border-line px-4 py-4 sm:px-5">
            <div>
              {title && (
                <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
              )}
              {description && (
                <p className="mt-1 text-[12px] leading-5 text-muted">{description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-subtle h-10 w-10 shrink-0 p-0 sm:h-8 sm:w-8"
              aria-label="Закрыть"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
