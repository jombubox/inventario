import { expect, test } from "@playwright/test";

test("system theme follows the OS, and a saved choice takes precedence", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const root = page.locator("html");
  const preference = page.getByRole("combobox", { name: "Tema de color" });
  await expect(preference).toHaveValue("system");
  await expect(root).toHaveAttribute("data-theme", "dark");

  await preference.selectOption("light");
  await page.goto("/contacto");
  await expect(preference).toHaveValue("light");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#app-theme-color")).toHaveAttribute("content", "#112a58");

  await preference.selectOption("system");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");
  expect(errors).toEqual([]);
});

test("mobile navigation and filter drawers restore keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menú de navegación" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const navigation = page.getByRole("navigation", { name: "Navegación móvil" });
  await expect(navigation.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(navigation).not.toBeVisible();
  await expect(menu).toBeFocused();

  await menu.click();
  await navigation.getByRole("link", { name: "Catálogo" }).click();
  await expect(page).toHaveURL(/\/catalogo$/u);

  const filters = page.getByRole("button", { name: "Filtros", exact: true });
  await filters.click();
  const drawer = page.getByRole("dialog", { name: "Filtrar catálogo" });
  await expect(drawer.getByLabel("Marca")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await expect(filters).toBeFocused();
});
