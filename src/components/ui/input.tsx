import { forwardRef, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type = "text", ...props }, ref) {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          "flex h-11 min-w-0 w-full rounded-control border border-input bg-field px-3 text-body text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted-foreground aria-invalid:border-danger aria-invalid:focus-visible:ring-danger",
          className,
        )}
        {...props}
      />
    );
  },
);
