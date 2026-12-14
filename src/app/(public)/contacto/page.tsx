import type { Metadata } from "next";
import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { ChatIcon, WhatsAppLink } from "@/components/ui/whatsapp-link";
import { contact } from "@/config/contact";

const title = `Contáctanos | ${contact.businessName}`;
const description = "Solicita cotizaciones de refacciones electrónicas por WhatsApp. Consulta disponibilidad, precio, envío o ayuda para identificar tu pieza.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/contacto" },
  openGraph: { title, description, url: "/contacto", type: "website", images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: contact.businessName }] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

export default function ContactPage() {
  return (
    <>
      <div className="border-b border-border bg-hero">
        <div className="public-container py-9 sm:py-12">
          <h1 className="text-h1 text-navy">Contáctanos</h1>
          <p className="mt-3 max-w-2xl text-body text-muted-foreground sm:text-lg">
            ¿Buscas una pieza electrónica o necesitas una cotización? Escríbenos por WhatsApp y te ayudamos a encontrar lo que necesitas.
          </p>
        </div>
      </div>
      <div className="public-container public-section grid grid-cols-1 items-start gap-6 md:grid-cols-2 lg:gap-10">
        <section aria-labelledby="whatsapp-contact-title" className="min-w-0 rounded-surface border border-border bg-card p-5 shadow-surface sm:p-7">
          <span className="inline-flex rounded-control bg-success/10 p-3 text-success"><ChatIcon /></span>
          <h2 id="whatsapp-contact-title" className="mt-5 text-h2 text-navy">Atención por WhatsApp</h2>
          <p className="mt-3 max-w-lg text-body text-muted-foreground">Solicita cotizaciones, consulta disponibilidad y opciones de envío o pregunta por una pieza.</p>
          <p className="mt-6 font-mono text-lg font-semibold text-foreground">{contact.displayPhone}</p>
          <WhatsAppLink size="lg" className="mt-5 min-h-12 w-full whitespace-normal py-3 text-center sm:w-auto">Enviar mensaje por WhatsApp</WhatsAppLink>
          <p className="mt-3 text-small text-muted-foreground">Se abrirá un mensaje preparado. Puedes revisarlo antes de enviarlo.</p>
        </section>
        <section className="min-w-0 rounded-surface border border-border bg-card p-5 sm:p-7">
          <h2 className="text-h3 text-navy">Ayúdanos a identificar tu refacción</h2>
          <ul className="mt-4 list-disc space-y-3 pl-5 text-body text-muted-foreground">
            <li>Comparte el número de parte o una fotografía legible de la pieza por WhatsApp.</li>
            <li>Incluye la marca y el modelo del equipo, si los conoces.</li>
            <li>Si ya encontraste un producto, usa su botón de WhatsApp: el mensaje incluirá su nombre, SKU y enlace.</li>
          </ul>
          <Link href="/catalogo" className={buttonStyles({ variant: "outline", className: "mt-7" })}>Explorar el catálogo <span aria-hidden="true">→</span></Link>
        </section>
      </div>
    </>
  );
}
