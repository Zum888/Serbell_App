"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export function Sheet({
  open,
  onClose,
  title,
  children,
  testId,
  full = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  testId?: string;
  full?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const host = document.getElementById("m-overlay");
  if (!host) return null;
  return createPortal(
    <div className="absolute inset-0 flex flex-col justify-end">
      <button type="button" aria-label="Cerrar" onClick={onClose} className="fade-in absolute inset-0 bg-[#152d44]/25" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-testid={testId}
        className={cn(
          "sheet-in relative flex max-h-[88%] flex-col rounded-t-[28px] bg-(--m-surface) pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-12px_rgb(21_45_68/0.25)] outline-none",
          full && "h-[88%]",
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-(--m-border)" />
        {title ? (
          <div className="flex items-center justify-between px-6 pb-2 pt-3">
            <h2 className="display text-[19px] font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 grid size-11 place-items-center rounded-full text-(--m-muted)">
              <X className="size-5" />
            </button>
          </div>
        ) : null}
        <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-6">{children}</div>
      </div>
    </div>,
    host,
  );
}
