import type { ReactNode } from "react";

import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";

export function MobileFilterDialog({ activeCount, children }: { activeCount: number; children: ReactNode }) {
  return (
    <div className="lg:hidden">
      <Drawer title="Filtrar catálogo" trigger={
        <>
          <Icon name="filter" />
          Filtros
          {activeCount > 0 ? (
            <span className="grid min-w-5 place-items-center rounded-full bg-action px-1.5 text-xs text-action-foreground">
              {activeCount}
            </span>
          ) : null}
        </>
      }>
        {children}
      </Drawer>
    </div>
  );
}
