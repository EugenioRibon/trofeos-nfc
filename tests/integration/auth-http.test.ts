import { beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { createUserInternal } from "@/server/organizations";
import { createOrganizationWithScope, resetDatabase } from "../helpers";

const BASE = "http://localhost:3000";

async function signIn(email: string, password: string, origin = BASE) {
  return auth.handler(
    new Request(`${BASE}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password }),
    }),
  );
}

/** El flujo HTTP real de Better Auth: cookie de sesión y lectura de sesión. */
describe("autenticación por HTTP", () => {
  beforeEach(async () => {
    await resetDatabase();
    const { organizationId } = await createOrganizationWithScope();
    await createUserInternal({
      email: "miembro@example.org",
      name: "Miembro",
      password: "contraseña-larga-123",
      role: "ORG_MEMBER",
      organizationId,
    });
  });

  it("inicia sesión, deja cookie y la sesión incluye rol y organización", async () => {
    const res = await signIn("miembro@example.org", "contraseña-larga-123");
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("better-auth.session_token");
    expect(cookie).toContain("HttpOnly");

    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(session?.user.email).toBe("miembro@example.org");
    expect((session?.user as { role?: string }).role).toBe("ORG_MEMBER");
    expect((session?.user as { organizationId?: string }).organizationId).toBeTruthy();
  });

  it("rechaza contraseñas incorrectas", async () => {
    // La comprobación de origen (403) no se prueba aquí: Better Auth la
    // desactiva en NODE_ENV=test. Se cubre en la prueba de extremo a extremo.
    expect((await signIn("miembro@example.org", "incorrecta-1234")).status).toBe(401);
  });
});
