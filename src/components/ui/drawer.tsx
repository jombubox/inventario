"use client";

import { useId, useRef, type ReactNode } from "react";

import { Button, type ButtonVariant } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export function Drawer({
  title,
  trigger,
  triggerLabel,
  triggerVariant = "outline",
  triggerClassName,
  closeOnLink = false,
  children,
}: {
  title: string;
  trigger: ReactNode;
  triggerLabel?: string;
  triggerVariant?: ButtonVariant;
  triggerClassName?: string;
  closeOnLink?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  return (
    <>
      <Button
        variant={triggerVariant}
        size={triggerLabel ? "icon" : undefined}
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        aria-controls={dialogId}
        onClick={(event) => {
          triggerRef.current = event.currentTarget;
          dialogRef.current?.showModal();
        }}
      >
        {trigger}
      </Button>
      <dialog
        id={dialogId}
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => triggerRef.current?.focus({ preventScroll: true })}
        className="m-0 ml-auto h-dvh max-h-none w-[min(92vw,25rem)] max-w-none border-l border-border bg-card p-0 text-foreground shadow-dialog open:flex open:flex-col"
        onClick={(event) => {
          if (event.target === event.currentTarget || (closeOnLink && event.target instanceof Element && event.target.closest("a[href]"))) {
            dialogRef.current?.close();
          }
        }}
      >
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
          <h2 id={titleId} className="text-h3">{title}</h2>
          <Button size="icon" variant="ghost" aria-label={`Cerrar ${title.toLowerCase()}`} onClick={() => dialogRef.current?.close()}>
            <Icon name="close" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </dialog>
    </>
  );
}
