import { PublicNavLinks } from "@/components/layout/public-nav-links";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icon";
import { WhatsAppLink } from "@/components/ui/whatsapp-link";

export function PublicMobileMenu() {
  return (
    <div className="lg:hidden">
      <Drawer
        title="Navegación"
        triggerLabel="Menú de navegación"
        triggerVariant="ghost"
        triggerClassName="border border-current/20 text-header-foreground hover:bg-current/10 focus-visible:ring-header-foreground focus-visible:ring-offset-header"
        trigger={<Icon name="menu" />}
        closeOnLink
      >
        <nav aria-label="Navegación móvil" className="grid gap-2">
          <PublicNavLinks />
          <WhatsAppLink className="mt-3 w-full">WhatsApp</WhatsAppLink>
        </nav>
      </Drawer>
    </div>
  );
}
