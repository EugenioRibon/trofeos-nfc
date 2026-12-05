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

/** Criterio: al abrir /t/[codigo] desde un móvil se llega a la página y el vídeo arranca al primer toque. */
test("móvil: de la pegatina al vídeo en un toque", async ({ page }) => {
  test.skip(test.info().project.name !== "iphone");
  // Código de una pegatina asignada, leído del panel del organizador
  await signIn(page, ORG_EMAIL, ORG_PASSWORD, "/panel/pegatinas?estado=ASSIGNED");
  const code = (await page.locator("tbody tr").first().locator("code").innerText()).trim();
  await page.context().clearCookies();
  const started = Date.now();
  await page.goto(`/t/${code}?o=qr`);
  await expect(page).toHaveURL(/\/p\//);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Otorgado a");
  const play = page.getByRole("button", { name: /Ver el discurso/ });
  await expect(play).toBeVisible();
  await play.tap();
  // Tras el toque, el reproductor pasa a modo controles y pide reproducir
  const video = page.locator("video");
  await expect(video).toHaveAttribute("controls", "");
  await expect
    .poll(async () => video.evaluate((v: HTMLVideoElement) => v.currentSrc))
    .toContain("/m/media/");
  expect(Date.now() - started).toBeLessThan(10_000);
  // Compartir y galería presentes
  await expect(page.getByRole("button", { name: "Compartir" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Fotografías de la entrega, 1 de/ })).toBeVisible();
});

/** Criterio: un usuario de una organización no puede acceder a nada de otra. */
test("aislamiento entre organizaciones en el panel", async ({ page, browser }) => {
  test.skip(test.info().project.name !== "desktop");
  // Datos de la organización A (seed)
  await signIn(page, ORG_EMAIL, ORG_PASSWORD, "/panel/eventos");
  await page
    .getByRole("link", { name: /Premios Jurídicos de Madrid/ })
    .first()
    .click();
  await page.waitForURL(/\/panel\/eventos\/[a-z0-9]+$/);
  const eventUrl = page.url();
  await page.getByRole("link", { name: "Premio Joven Jurista" }).click();
  await page.waitForURL(/\/panel\/premios\/[a-z0-9]+$/);
  const awardUrl = page.url();
  const previewUrl = `${awardUrl}/vista-previa`;
  const mediaUrl = await page.locator("img[src^='/panel/m/']").first().getAttribute("src");

  // El administrador crea la organización B con un usuario
  const stamp = Date.now();
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, ADMIN_EMAIL, ADMIN_PASSWORD, "/admin/organizaciones/nueva");
  await admin.getByLabel("Nombre").fill(`Org B ${stamp}`);
  await admin.getByLabel("Identificador").fill(`org-b-${stamp}`);
  await admin.getByRole("button", { name: "Crear" }).click();
  await admin.goto("/admin/usuarios");
  await admin.getByLabel("Nombre").fill("Usuario B");
  await admin.getByLabel("Correo electrónico").fill(`b-${stamp}@example.org`);
  await admin.getByLabel("Contraseña inicial").fill("contraseña-b-12345");
  await admin.getByLabel("Organización").selectOption({ label: `Org B ${stamp}` });
  await admin.getByRole("button", { name: "Nuevo usuario" }).click();
  await expect(admin.getByText("Usuario creado.")).toBeVisible();
  await adminContext.close();

  // El usuario B no ve nada de A
  const bContext = await browser.newContext();
  const b = await bContext.newPage();
  await signIn(b, `b-${stamp}@example.org`, "contraseña-b-12345", "/panel/eventos");
  await expect(b.getByText("Todavía no hay eventos")).toBeVisible();
  for (const url of [eventUrl, awardUrl, previewUrl]) {
    const r = await b.request.get(url);
    expect(r.status(), url).toBe(404);
  }
  const m = await b.request.get(mediaUrl!);
  expect(m.status()).toBe(404);
  const stickers = await b.goto("/panel/pegatinas");
  expect(stickers?.status()).toBe(200);
  await expect(b.getByText("No hay pegatinas")).toBeVisible();
  await bContext.close();
});
