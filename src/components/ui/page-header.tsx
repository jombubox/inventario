import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type PageHeaderProps = {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-4 rounded-surface border border-border bg-card p-4 shadow-surface sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:px-6 sm:py-5", className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 text-label text-link">{eyebrow}</p>
        ) : null}
        <h1 className="break-words text-h1">{title}</h1>
        {description ? (
          <p className="mt-2 break-words text-body text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
