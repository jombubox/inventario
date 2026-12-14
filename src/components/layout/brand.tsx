import Image from "next/image";

import { cn } from "@/lib/cn";

type BrandProps = {
  admin?: boolean;
  inverse?: boolean;
  className?: string;
};

export function Brand({ admin = false, inverse = false, className }: BrandProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src="/logo.svg"
        alt="Jombubox"
        data-inverse={inverse}
        width={5517}
        height={1184}
        loading="eager"
        className={cn("brand-logo h-auto", admin ? "w-28 sm:w-36" : "w-32 sm:w-[9.375rem]")}
      />
    </span>
  );
}
