import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminBreadcrumbs } from "@/components/layout/admin-breadcrumbs";
import { AdminHeader } from "@/components/layout/admin-header";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { getDb } from "@/db";
import { ArchiveFeedback } from "@/features/archives/components/archive-feedback";
import { requireAdmin } from "@/features/auth/server/admin-auth";
import { AdminQuickAddButton, AdminQuickAddProvider } from "@/features/inventory/components/quick-add-inventory";
import { listQuickAddOptions } from "@/features/inventory/data/quick-add-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Gestión de inventario",
  description: "Gestión de inventario de Jombubox.",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireAdmin();
  const quickAddOptions = await listQuickAddOptions(getDb());

  return (
    <AdminQuickAddProvider options={quickAddOptions}>
      <div className="admin-workspace mx-auto grid min-h-dvh w-full max-w-[110rem] bg-background lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <AdminSidebar />
        <div className="min-w-0">
          <AdminHeader />
          <AdminBreadcrumbs />
          <main id="gestion" tabIndex={-1} className="scroll-mt-20 px-4 pb-6 pt-4 sm:px-7 sm:pb-8 lg:px-8 lg:pb-9">
            <div data-admin-chrome data-admin-quick-add className="mb-4 lg:hidden"><AdminQuickAddButton compact className="min-h-11 w-auto" /></div>
            <ArchiveFeedback>{children}</ArchiveFeedback>
          </main>
        </div>
      </div>
    </AdminQuickAddProvider>
  );
}
