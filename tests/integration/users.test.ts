import { beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { createUserInternal } from "@/server/organizations";
import { createOrganizationWithScope, resetDatabase } from "../helpers";

describe("usuarios y autenticación", () => {
  beforeEach(resetDatabase);

  it("el usuario creado por el administrador inicia sesión con Better Auth", async () => {
    const { organizationId } = await createOrganizationWithScope();
    const user = await createUserInternal({
      email: "miembro@example.org",
      name: "Miembro",
      password: "contraseña-larga-123",
      role: "ORG_MEMBER",
      organizationId,
    });
    expect(user.organizationId).toBe(organizationId);

    const ok = await auth.api.signInEmail({
      body: { email: "miembro@example.org", password: "contraseña-larga-123" },
    });
    expect(ok.user.email).toBe("miembro@example.org");
    expect((ok.user as { role?: string }).role).toBe("ORG_MEMBER");

    await expect(
      auth.api.signInEmail({ body: { email: "miembro@example.org", password: "incorrecta-1234" } }),
    ).rejects.toThrow();
  });

  it("el alta pública está desactivada", async () => {
    await expect(
      auth.api.signUpEmail({
        body: { email: "nuevo@example.org", password: "contraseña-larga-123", name: "Nuevo" },
      }),
    ).rejects.toThrow();
  });
});
