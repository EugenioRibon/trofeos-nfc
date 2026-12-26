import { beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { createUserInternal } from "@/server/organizations";
import { createOrganizationWithScope, resetDatabase, testSecret } from "../helpers";

const PASS = testSecret();

describe("usuarios y autenticación", () => {
  beforeEach(resetDatabase);

  it("el usuario creado por el administrador inicia sesión con Better Auth", async () => {
    const { organizationId } = await createOrganizationWithScope();
    const user = await createUserInternal({
      email: "miembro@example.org",
      name: "Miembro",
      password: PASS,
      role: "ORG_MEMBER",
      organizationId,
    });
    expect(user.organizationId).toBe(organizationId);

    const ok = await auth.api.signInEmail({
      body: { email: "miembro@example.org", password: PASS },
    });
    expect(ok.user.email).toBe("miembro@example.org");
    expect((ok.user as { role?: string }).role).toBe("ORG_MEMBER");

    await expect(
      auth.api.signInEmail({ body: { email: "miembro@example.org", password: `${PASS}-mal` } }),
    ).rejects.toThrow();
  });

  it("el alta pública está desactivada", async () => {
    await expect(
      auth.api.signUpEmail({
        body: { email: "nuevo@example.org", password: PASS, name: "Nuevo" },
      }),
    ).rejects.toThrow();
  });
});
