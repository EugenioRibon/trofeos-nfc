import { expect, test, type Page } from "@playwright/test";
import { ORG_EMAIL, ORG_PASSWORD } from "./fixtures";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@trofeos.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "admin-trofeos-2026";

async function signIn(page: Page, email: string, password: string, next = "/panel") {
  await page.goto(`/acceso?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/acceso"));
}

test("pegatinas: lote, asignación, QR, hoja y redirección", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop");
  await signIn(page, ORG_EMAIL, ORG_PASSWORD, "/panel/pegatinas");
  const label = `Lote e2e ${Date.now()}`;

  await page.getByLabel("Número de pegatinas").fill("3");
  await page.getByLabel("Etiqueta del lote").fill(label);
  await page.getByRole("button", { name: "Generar lote" }).click();
  await expect(page.getByText("Lote creado con 3 pegatinas.")).toBeVisible();

  // Filtra por el lote nuevo y asigna la primera pegatina a un premio publicado del seed
  await page
    .getByText(label)
    .locator("..")
    .locator("..")
    .getByRole("link", { name: "Todas" })
    .click();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(3);
  const code = (await rows.first().locator("code").innerText()).trim();
  const select = rows.first().getByRole("combobox");
  const optionValue = await select
    .locator("option", { hasText: "Premio Joven Jurista" })
    .getAttribute("value");
  await select.selectOption(optionValue!);
  await expect(page.getByText("Pegatina asignada.")).toBeVisible();
  await expect(rows.first().getByText("Asignada")).toBeVisible();

  // QR en PNG
  const png = await page.request.get(
    (await rows.first().getByRole("link", { name: "QR" }).getAttribute("href")) ?? "",
  );
  expect(png.status()).toBe(200);
  expect(png.headers()["content-type"]).toBe("image/png");

  // Hoja imprimible del lote
  const sheetHref = await page
    .getByText(label)
    .locator("..")
    .locator("..")
    .getByRole("link", { name: "Hoja imprimible" })
    .getAttribute("href");
  await page.goto(sheetHref!);
  await expect(page.getByRole("heading", { name: new RegExp(label) })).toBeVisible();
  await expect(page.getByText(code)).toBeVisible();
  await expect(page.getByText("Premio Joven Jurista").first()).toBeVisible();

  // ZIP de QR
  const batchId = sheetHref!.split("/").pop()!;
  const zip = await page.request.get(`/panel/pegatinas/lotes/${batchId}/qr.zip`);
  expect(zip.status()).toBe(200);
  expect(zip.headers()["content-type"]).toBe("application/zip");

  // La pegatina redirige al premio; una desactivada deja de hacerlo
  const res = await page.request.get(`/t/${code}?o=qr`, { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  expect(res.headers()["location"]).toMatch(/\/p\/premio-joven-jurista/);

  await page.goto(`/panel/pegatinas?lote=${batchId}`);
  await page.locator("tbody tr").first().getByRole("button", { name: "Desactivar" }).click();
  await expect(page.getByText(/Pegatina desactivada/)).toBeVisible();
  const off = await page.request.get(`/t/${code}`, { maxRedirects: 0 });
  expect(off.headers()["location"]).toBe("/no-disponible");

  // Actividad del evento muestra la apertura
  await page.goto("/panel/actividad");
  await expect(page.getByRole("heading", { name: "Actividad" })).toBeVisible();
  await page.getByRole("link", { name: /Premios Jurídicos de Madrid/ }).click();
  await expect(page.locator("tbody").last().getByText(code)).toBeVisible();
});

test("administración: organizaciones y usuarios solo para el administrador", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop");
  await signIn(page, ORG_EMAIL, ORG_PASSWORD, "/admin");
  await expect(
    page.getByText("Esta área es solo para administradores de la plataforma."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();

  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD, "/admin");
  const stamp = Date.now();
  await page.getByRole("link", { name: "Nueva organización" }).click();
  await page.getByLabel("Nombre").fill(`Org e2e ${stamp}`);
  await page.getByLabel("Identificador").fill(`org-e2e-${stamp}`);
  await page.getByRole("button", { name: "Crear" }).click();
  await expect(page.getByRole("link", { name: `Org e2e ${stamp}` })).toBeVisible();

  await page.getByRole("link", { name: "Usuarios" }).click();
  await page.getByLabel("Nombre").fill("Usuario e2e");
  await page.getByLabel("Correo electrónico").fill(`e2e-${stamp}@example.org`);
  await page.getByLabel("Contraseña inicial").fill("contraseña-e2e-123");
  await page.getByLabel("Organización").selectOption({ label: `Org e2e ${stamp}` });
  await page.getByRole("button", { name: "Nuevo usuario" }).click();
  await expect(page.getByText("Usuario creado.")).toBeVisible();
  await expect(page.getByText(`e2e-${stamp}@example.org`)).toBeVisible();
});
