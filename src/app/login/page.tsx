import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Brand } from "@/components/layout/brand";
import { Card, CardContent } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSession,
} from "@/features/auth/server/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Acceso administrativo seguro a Jombubox.",
  robots: { index: false, follow: false },
};

export default async function LoginPage() {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (await verifyAdminSession(token)) redirect("/admin");

  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-brand-navy px-5 py-16">
      <div className="hero-artwork pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />
      <div className="absolute top-4 right-4 text-white"><ThemeToggle /></div>
      <div className="relative w-full max-w-md">
        <div className="mx-auto mb-6 flex w-fit justify-center px-5 py-3">
          <Brand admin inverse />
        </div>
        <Card className="shadow-dialog">
          <CardContent className="p-6 sm:p-8">
            <h1 className="text-h2 text-navy">Bienvenido a Jombubox</h1>
            <p className="mt-2 text-small text-muted-foreground">
              Inicia sesión para gestionar productos, inventario y ubicaciones.
            </p>
            <div className="mt-7">
              <LoginForm />
            </div>
          </CardContent>
        </Card>
        <p className="mt-5 text-center text-small text-white/85">
          No existe registro público. Solicita acceso a un administrador.
        </p>
      </div>
    </main>
  );
}
