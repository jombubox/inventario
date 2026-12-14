import { AdminNavigation } from "@/components/layout/admin-sidebar";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";

export function AdminMobileNav() {
  return (
    <div className="lg:hidden">
      <Drawer
        title="Navegación de gestión"
        triggerLabel="Menú de gestión"
        triggerVariant="ghost"
        triggerClassName="border border-current/20 text-header-foreground hover:bg-current/10 focus-visible:ring-header-foreground focus-visible:ring-offset-header"
        trigger={<Icon name="menu" />}
        closeOnLink
      >
        <AdminNavigation mobile />
      </Drawer>
    </div>
  );
}
