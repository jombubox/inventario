import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

const source = process.env.TEST_DATABASE_URL ? new URL(process.env.TEST_DATABASE_URL) : null;
const safe = source && ["127.0.0.1", "localhost"].includes(source.hostname) && source.pathname === "/jumbobox_test";
test.beforeEach(() => { if (!safe) throw new Error("Sales browser tests require disposable local PostgreSQL"); });
async function login(page: import("@playwright/test").Page) {
  await page.goto("/login"); await page.getByLabel("Correo electrónico").fill(process.env.ADMIN_EMAIL ?? "admin@e2e.local"); await page.getByLabel("Contraseña", { exact: true }).fill(process.env.ADMIN_PASSWORD ?? "JombuBox-E2E-Admin-123!"); await page.getByRole("button", { name: "Iniciar sesión" }).click(); await expect(page).toHaveURL(/\/admin$/u);
}
test("public navigation hides all admin links while direct admin routes remain protected", async ({ page }) => {
  for (const path of ["/", "/catalogo", "/contacto"]) { await page.goto(path); await expect(page.locator('a[href^="/admin"]')).toHaveCount(0); }
  await page.goto("/admin/ventas"); await expect(page).toHaveURL(/\/login/u);
  expect((await page.request.get("/api/admin/sales")).status()).toBe(401); expect((await page.request.get("/api/admin/sales/export")).status()).toBe(401);
  await login(page); await page.goto("/admin/ventas"); await expect(page.getByRole("heading", { name: "Ventas", exact: true })).toBeVisible(); await page.goto("/"); await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
});

test("public stock refreshes after a committed sale, sellable return and cancellation", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const sku = `CACHE-E2E-${testInfo.project.name.toUpperCase()}-${Date.now()}`;
  const slug = sku.toLowerCase();
  const pool = new Pool({ connectionString: source!.href });
  let productId: string;
  let inventoryItemId: string;
  try {
    const product = await pool.query<{ id: string }>(
      "insert into products(sku,slug,brand_id,component_type_id,title,sale_price,status,is_public) select $1,$2,b.id,c.id,$1,100,'ACTIVE',true from brands b,component_types c where b.code='SAM' and c.code='MB' returning id",
      [sku, slug],
    );
    productId = product.rows[0]!.id;
    const inventory = await pool.query<{ id: string }>(
      "insert into inventory_items(product_id,quantity,condition) values ($1,3,'USED_GOOD') returning id",
      [productId],
    );
    inventoryItemId = inventory.rows[0]!.id;
  } finally {
    await pool.end();
  }

  await login(page);
  async function salesRequest(path: string, data?: object) {
    return page.evaluate(async ({ path, data }) => {
      const response = await fetch(path, data ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      } : undefined);
      return { status: response.status, body: await response.json() };
    }, { path, data });
  }
  async function expectStock(label: string) {
    await page.goto(`/catalogo/${slug}`);
    const heading = page.getByRole("heading", { name: sku, exact: true });
    await expect(page.locator("section").filter({ has: heading }).getByText(label, { exact: true })).toBeVisible();
  }

  await expectStock("Disponible");
  const sale = await salesRequest("/api/admin/sales", {
    key: randomUUID(), status: "COMPLETED", customer: {}, delivery: { method: "PICKUP" },
    items: [{ productId, unitPriceCents: 10000, discountCents: 0, allocations: [{ inventoryItemId, quantity: 3 }] }],
    orderDiscountCents: 0, shippingCents: 0, taxCents: 0,
  });
  expect(sale.status).toBe(201);
  const { id } = sale.body as { id: string };
  const salePath = `/api/admin/sales/${id}`;
  await expectStock("Agotado");

  const { allocations } = (await salesRequest(salePath)).body as { allocations: { id: string }[] };
  const returned = await salesRequest(salePath, {
    action: "return", key: randomUUID(), reason: "Retorno E2E", condition: "Bueno", creditCents: 10000,
    items: [{ allocationId: allocations[0]!.id, quantity: 1, disposition: "SELLABLE" }],
  });
  expect(returned.status).toBe(200);
  await expectStock("Pocas piezas");

  const cancelled = await salesRequest(salePath, {
    action: "cancel", key: randomUUID(), reason: "Cancelación E2E", restoreStock: true,
  });
  expect(cancelled.status).toBe(200);
  await expectStock("Disponible");
});
test("admin registers a shipped sale, records payments, returns, refunds, prints and searches history", async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const pool = new Pool({ connectionString: source!.href }); const marker = `SALES-E2E-${testInfo.project.name.toUpperCase()}-${Date.now()}`;
  try {
    const p = (await pool.query("insert into products(sku,slug,brand_id,component_type_id,title,sale_price,status,warranty) select $1,$2,b.id,c.id,$3,100.01,'ACTIVE','30 días' from brands b,component_types c where b.code='SAM' and c.code='MB' returning id", [marker, marker.toLowerCase(), `Producto ${marker}`])).rows[0];
    await pool.query("insert into inventory_items(product_id,quantity,legacy_bag_number,condition) values ($1,5,'E2E-VENTAS','USED_GOOD')", [p.id]);
    await login(page); await page.goto("/admin/ventas"); await page.getByRole("link", { name: "Nueva venta", exact: true }).click();
    await page.getByLabel("Buscar producto o stock").fill(marker); await page.getByRole("button", { name: "Agregar origen", exact: true }).click();
    await page.getByLabel(/^Cantidad ·/u).fill("2"); await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await page.getByLabel("Nombre completo", { exact: true }).fill(`Cliente ${marker}`); await page.getByLabel("Número de celular", { exact: true }).fill("5512345678");
    await page.getByRole("button", { name: "Anterior", exact: true }).click(); await expect(page.getByLabel(/^Cantidad ·/u)).toHaveValue("2"); await page.getByRole("button", { name: "Continuar", exact: true }).click(); await expect(page.getByLabel("Nombre completo", { exact: true })).toHaveValue(`Cliente ${marker}`);
    await page.getByRole("button", { name: "Continuar", exact: true }).click(); await page.getByLabel("Método de entrega").selectOption("SHIPPING"); await page.getByRole("button", { name: "Usar nombre y celular del cliente" }).click();
    for (const [label, value] of [["Calle", "Calle sintética"], ["Número exterior", "42"], ["Colonia", "Pruebas"], ["Código postal", "01000"], ["Ciudad / municipio", "Ciudad de México"], ["Estado", "Ciudad de México"]]) await page.getByLabel(label!, { exact: true }).fill(value!);
    await page.getByRole("button", { name: "Continuar", exact: true }).click(); await page.getByLabel("Importe recibido (MXN)").fill("50"); await page.getByLabel("Método de pago", { exact: true }).selectOption("TRANSFER"); await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await page.getByRole("button", { name: "Revisar y completar" }).click(); await page.getByRole("button", { name: "Confirmar venta", exact: true }).click(); await expect(page).toHaveURL(/\/admin\/ventas\/[a-f0-9-]+$/u); const saleUrl = page.url();
    await expect(page.getByText("Pago: Pago parcial", { exact: true })).toBeVisible(); expect((await pool.query("select quantity from inventory_items where product_id=$1", [p.id])).rows[0].quantity).toBe(3);
    await page.getByRole("button", { name: "Registrar pago", exact: true }).click(); await page.getByRole("button", { name: "Confirmar: registrar pago recibido" }).click(); await expect(page.getByText("Pago: Pagada", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Actualizar entrega", exact: true }).click(); await page.getByLabel("Estado de entrega", { exact: true }).selectOption("SHIPPED"); await page.getByLabel("Paquetería", { exact: true }).fill("Transportista de prueba"); await page.getByLabel("Número de guía", { exact: true }).fill(`GUIA-${marker}`); await page.getByRole("button", { name: "Confirmar: actualizar entrega" }).click(); await expect(page.getByText("Entrega: Enviado", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Registrar devolución", exact: true }).click(); await page.getByLabel(/^Cantidad a devolver ·/u).fill("1"); await page.getByLabel(/^Destino ·/u).selectOption("DAMAGED"); await page.getByLabel("Motivo de devolución", { exact: true }).fill("Daño al recibir"); await page.getByLabel("Condición del producto devuelto").fill("Conector dañado"); await page.getByLabel("Abono por devolución (MXN)").fill("100.01"); await page.getByRole("button", { name: "Confirmar: registrar devolución" }).click(); await expect(page.getByText("Pago: Reembolso pendiente", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Registrar reembolso", exact: true }).click(); await page.getByRole("button", { name: "Confirmar: registrar reembolso realizado" }).click(); await expect(page.getByText("Pago: Pagada", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Ver recibo" }).click(); await expect(page.getByRole("heading", { name: "Recibo comercial de venta" })).toBeVisible(); await expect(page.getByText("Este recibo no es una factura fiscal ni un CFDI.")).toBeVisible();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ media: "print" });
    const receipt = page.locator("#sales-receipt");
    await expect(receipt).toBeVisible();
    await expect(receipt).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(receipt).toHaveCSS("color", "rgb(0, 0, 0)");
    await expect(page.locator(".admin-workspace")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await page.screenshot({ path: testInfo.outputPath("receipt-print.png"), fullPage: true });
    if (!testInfo.project.name.startsWith("mobile")) await page.pdf({ path: testInfo.outputPath("receipt.pdf"), format: "A4" });
    await page.emulateMedia({ media: "screen", colorScheme: "light" });
    await page.goto("/admin/ventas"); await page.getByLabel("Buscar ventas", { exact: true }).fill(marker); await page.getByRole("combobox", { name: "Estado de venta", exact: true }).selectOption("COMPLETED"); await page.getByRole("button", { name: "Aplicar filtros", exact: true }).click(); await expect(page.getByRole("link", { name: "Ver venta", exact: true })).toHaveCount(1);
    const download = await page.request.get(`/api/admin/sales/export?q=${marker}`); expect(download.status()).toBe(200); expect(await download.text()).toContain(marker); expect((await page.request.get(`/api/admin/sales/export?report=true&q=${marker}`)).status()).toBe(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true); await page.screenshot({ path: testInfo.outputPath("sales-history.png"), fullPage: true });
    await page.goto(saleUrl); await page.getByRole("button", { name: "Cancelar venta", exact: true }).click(); await page.getByLabel("Motivo de cancelación").fill("Resto cancelado en prueba"); await page.getByRole("button", { name: "Confirmar: cancelar venta" }).click(); await expect(page.getByText("Venta: Cancelada", { exact: true })).toBeVisible();
    const rows = (await pool.query("select status,quantity from inventory_items where product_id=$1 order by status", [p.id])).rows; expect(rows).toEqual([{ status: "AVAILABLE", quantity: 4 }, { status: "DAMAGED", quantity: 1 }]);
  } finally { await pool.end(); }
});
