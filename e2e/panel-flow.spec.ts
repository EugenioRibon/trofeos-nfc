import { expect, test, type Page } from "@playwright/test";
import { makeFixtures, ORG_EMAIL, ORG_PASSWORD } from "./fixtures";

/**
 * Flujo principal del organizador: entrar, crear un evento, dar de alta un
 * premio, subir vídeo y fotos, registrar el consentimiento, publicar y
 * comprobar la página pública.
 */

async function signIn(page: Page) {
  await page.goto("/acceso");
  await page.getByLabel("Correo electrónico").fill(ORG_EMAIL);
  await page.getByLabel("Contraseña").fill(ORG_PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/panel\/eventos/);
}

test("sin sesión, el panel redirige al acceso", async ({ page }) => {
  await page.goto("/panel/eventos");
  await expect(page).toHaveURL(/\/acceso\?next=/);
});

test("crear evento, premio con medios y publicar", async ({ page }) => {
  test.skip(
    test.info().project.name !== "desktop",
    "la subida de archivos se prueba en escritorio",
  );
  const fixtures = await makeFixtures();
  const stamp = Date.now();
  await signIn(page);

  // Evento
  await page.getByRole("link", { name: "Nuevo evento" }).click();
  await page.getByLabel("Nombre del evento").fill(`Gala de prueba ${stamp}`);
  await page.getByLabel("Edición").fill("I edición");
  await page.getByLabel("Fecha").fill("2026-12-15");
  await page.getByLabel("Lugar").fill("Madrid");
  await page.getByRole("button", { name: "Crear evento" }).click();
  await expect(page).toHaveURL(/\/panel\/eventos\/[a-z0-9]+$/);
  await expect(page.getByRole("heading", { name: `Gala de prueba ${stamp}` })).toBeVisible();

  // Alta rápida
  await page.getByLabel("Nombre del premio").fill("Premio de Prueba");
  await page.getByLabel("Premiado").fill("Persona Premiada");
  await page.getByRole("button", { name: "Añadir premio" }).click();
  const awardLink = page.getByRole("link", { name: "Premio de Prueba" });
  await expect(awardLink).toBeVisible();

  // Alta en lote
  await page
    .getByLabel("Alta en lote")
    .fill("Premio Lote Uno; Persona Uno; Cargo Uno\nPremio Lote Dos; Persona Dos");
  await expect(page.getByText("Se crearán 2 premios")).toBeVisible();
  await page.getByRole("button", { name: "Crear premios" }).click();
  await expect(page.getByRole("link", { name: "Premio Lote Dos" })).toBeVisible();

  // Detalle del premio: medios
  await awardLink.click();
  await expect(page.getByRole("heading", { name: "Premio de Prueba" })).toBeVisible();
  await page.getByLabel("Subir vídeo").setInputFiles(fixtures.video);
  await page.getByLabel("Añadir fotos").setInputFiles(fixtures.photos);
  await expect(page.getByText("discurso.mp4")).toBeVisible();
  // El worker procesa; el estado pasa a Listo
  await expect(page.getByText("Listo", { exact: true })).toHaveCount(3, { timeout: 90_000 });

  // Sin consentimiento no se puede publicar
  await expect(page.getByRole("button", { name: "Publicar" })).toBeDisabled();
  await page.getByLabel("Consentimiento del premiado registrado").check();
  await expect(page.getByText(/Registrado el/)).toBeVisible();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByText("Premio publicado.")).toBeVisible();

  // Página pública
  const publicUrl = await page.locator("code", { hasText: "/p/" }).first().innerText();
  const path = new URL(publicUrl).pathname;
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Persona Premiada");
  await expect(page.getByRole("button", { name: /Ver el discurso/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /Fotografías de la entrega, 1 de 2/ })).toBeVisible();

  // Despublicar retira la página
  await page.goBack();
  await page.getByRole("button", { name: "Despublicar" }).click();
  await expect(page.getByText("Premio retirado.")).toBeVisible();
  const res = await page.request.get(path);
  expect(res.status()).toBe(404);
});
