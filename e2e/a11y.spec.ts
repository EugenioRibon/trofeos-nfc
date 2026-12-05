import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ORG_EMAIL, ORG_PASSWORD } from "./fixtures";

/**
 * Accesibilidad automática con axe (WCAG 2.1 A y AA) en las páginas públicas
 * y las del panel. Fallan las violaciones serias o críticas.
 */

const PUBLIC_AWARD = "/p/premio-a-la-trayectoria-juridica-carmen-olivares-lamadrid";

async function audit(page: Page, exclude: string[] = []) {
  let builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]);
  for (const sel of exclude) builder = builder.exclude(sel);
  const results = await builder.analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    serious.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
  ).toEqual([]);
  return results.violations;
}

async function signIn(page: Page) {
  await page.goto("/acceso");
  await page.getByLabel("Correo electrónico").fill(ORG_EMAIL);
  await page.getByLabel("Contraseña").fill(ORG_PASSWORD);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL(/\/panel\/eventos/);
}

test.describe("accesibilidad", () => {
  test("página pública del premio y no disponible", async ({ page }) => {
    await page.goto(PUBLIC_AWARD);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await audit(page);
    await page.goto("/no-disponible");
    await audit(page);
  });

  test("acceso y panel", async ({ page }) => {
    test.skip(test.info().project.name !== "desktop");
    await page.goto("/acceso");
    await audit(page);
    await signIn(page);
    await audit(page);
    await page
      .getByRole("link", { name: /Premios Jurídicos de Madrid/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /Premios Jurídicos de Madrid/ })).toBeVisible();
    // En navegación cliente el <title> llega en el flujo de metadatos, un instante después del contenido
    await expect(page).toHaveTitle(/Premios Jurídicos de Madrid/);
    await audit(page);
    await page.getByRole("link", { name: "Premio Joven Jurista" }).click();
    await expect(page.getByRole("heading", { name: "Premio Joven Jurista" })).toBeVisible();
    await expect(page).toHaveTitle(/Premio Joven Jurista/);
    await audit(page);
    await page.goto("/panel/pegatinas");
    await audit(page);
    await page.goto("/panel/actividad");
    await audit(page);
    await page.goto("/panel/organizacion");
    await audit(page);
  });
});
