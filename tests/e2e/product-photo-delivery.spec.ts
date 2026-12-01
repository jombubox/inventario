import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";
import { directUpload } from "./helpers/direct-upload";
import { testImage } from "./helpers/test-image";

const database = process.env.TEST_DATABASE_URL ? new URL(process.env.TEST_DATABASE_URL) : null;
const local = database && ["localhost", "127.0.0.1"].includes(database.hostname) && database.pathname === "/jumbobox_test";
test.skip(!local || Boolean(process.env.PLAYWRIGHT_BASE_URL), "Requires disposable storage and PostgreSQL.");

test("serves responsive photos with conditional reads and revokes old URLs after archive", async ({ page, request, baseURL }) => {
  test.setTimeout(90_000);
  const sku = `PHOTO-${randomUUID().slice(0, 8).toUpperCase()}`;
  const pool = new Pool({ connectionString: database!.href });
  let id: string;
  try {
    const { rows } = await pool.query<{ id: string }>(`
      insert into products (sku, slug, title, brand_id, component_type_id, status, is_public)
      select $1, lower($1), $2, brand_id, component_type_id, 'ACTIVE', true
      from products where status = 'ACTIVE' limit 1 returning id
    `, [sku, sku]);
    await pool.query("delete from operational_rate_limits where key in ('image-upload:admin', 'image-confirm:admin')");
    id = rows[0]!.id;
  } finally {
    await pool.end();
  }
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(process.env.ADMIN_EMAIL ?? "admin@e2e.local");
  await page.getByLabel("Contraseña").fill(process.env.ADMIN_PASSWORD ?? "JombuBox-E2E-Admin-123!");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/admin$/u);

  const original = testImage(1900, 1400);
  const confirmation = await directUpload(page, {
    headers: { origin: baseURL! },
    multipart: { productId: id, alt: "Tarjeta con detalles", file: { name: "placa (frente).png", mimeType: "image/png", buffer: original } },
  });
  expect(confirmation.status()).toBe(201);
  expect((await confirmation.json()).image.metadata.imageOptimization.variants.catalog).toBeTruthy();

  const catalog = page.getByRole("link", { name: new RegExp(sku, "u") }).getByRole("img", { name: "Tarjeta con detalles" });
  await page.goto(`/catalogo?q=${sku}`);
  await expect(catalog).toHaveAttribute("src", /\/catalog$/u);
  await expect(catalog).toHaveAttribute("srcset", /320w.*640w/u);
  const responsiveUrl = await catalog.getAttribute("src");
  const photo = await request.get(responsiveUrl!);
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toBe("image/webp");
  expect(photo.headers()["cache-control"]).toContain("no-cache");
  const length = Number(photo.headers()["content-length"] ?? photo.headers()["x-photo-content-length"]);
  expect(length).toBeLessThan(original.length);
  expect(await photo.body()).toHaveLength(length);
  const head = await request.head(responsiveUrl!);
  expect(head.status()).toBe(200);
  expect(Number(head.headers()["content-length"] ?? head.headers()["x-photo-content-length"])).toBe(length);
  expect((await request.get(responsiveUrl!, { headers: { "If-None-Match": photo.headers().etag! } })).status()).toBe(304);

  await page.goto(`/catalogo/${sku.toLowerCase()}`);
  await page.getByRole("button", { name: /Ampliar fotos/u }).click();
  const viewer = page.getByRole("dialog");
  const originalUrl = await viewer.getByRole("img", { name: "Tarjeta con detalles" }).getAttribute("src");
  const originalResponse = await request.get(originalUrl!);
  expect(originalResponse.status()).toBe(200);
  expect(await originalResponse.body()).toEqual(original);

  await page.goto(`/admin/productos/${id}`);
  const adminThumbnail = await page.getByRole("button", { name: "Ver foto 1" }).getByRole("img").getAttribute("src");
  expect((await request.get(adminThumbnail!)).status()).toBe(404);
  expect((await page.request.get(adminThumbnail!)).headers()["cache-control"]).toContain("no-store");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Archivar producto", exact: true }).click();
  await expect.poll(async () => (await request.get(responsiveUrl!, { headers: { "If-None-Match": photo.headers().etag! } })).status()).toBe(404);
  expect((await request.get(originalUrl!)).status()).toBe(404);
  expect((await page.request.get(adminThumbnail!)).status()).toBe(200);
});
