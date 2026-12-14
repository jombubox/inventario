import type { SelectHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "flex h-11 min-w-0 w-full rounded-control border border-input bg-field px-3 text-body text-foreground outline-none transition-colors hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted-foreground aria-invalid:border-danger aria-invalid:focus-visible:ring-danger",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}
