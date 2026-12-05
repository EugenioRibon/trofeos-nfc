import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, RuleError } from "@/server/errors";
import {
  createOrganization,
  createUser,
  listOrganizations,
  listUsers,
  updateOrganization,
} from "@/server/organizations";
import type { Scope } from "@/server/scope";
import { createOrganizationWithScope, resetDatabase } from "../helpers";

const admin: Scope = { userId: "admin", role: "PLATFORM_ADMIN", organizationId: null };

describe("administración de plataforma", () => {
  beforeEach(resetDatabase);

  it("solo el administrador gestiona organizaciones y usuarios", async () => {
    const member = await createOrganizationWithScope();
    await expect(listOrganizations(member.scope)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      createOrganization(member.scope, { name: "X", slug: "x-org", accentColor: "#B08D57" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listUsers(member.scope)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("crea y edita organizaciones con identificador único", async () => {
    const org = await createOrganization(admin, {
      name: "Colegio",
      slug: "colegio",
      accentColor: "#B08D57",
    });
    await expect(
      createOrganization(admin, { name: "Otro", slug: "colegio", accentColor: "#B08D57" }),
    ).rejects.toBeInstanceOf(RuleError);
    const updated = await updateOrganization(admin, org.id, {
      name: "Colegio Mayor",
      slug: "colegio",
      accentColor: "#112233",
    });
    expect(updated.name).toBe("Colegio Mayor");
    expect(updated.accentColor).toBe("#112233");
    expect((await listOrganizations(admin)).map((o) => o.slug)).toContain("colegio");
  });

  it("crea usuarios: un miembro necesita organización y el correo es único", async () => {
    const org = await createOrganization(admin, {
      name: "Colegio",
      slug: "colegio",
      accentColor: "#B08D57",
    });
    await expect(
      createUser(admin, {
        email: "m@example.org",
        name: "M",
        password: "contraseña-larga",
        role: "ORG_MEMBER",
      }),
    ).rejects.toBeInstanceOf(RuleError);
    const user = await createUser(admin, {
      email: "m@example.org",
      name: "M",
      password: "contraseña-larga",
      role: "ORG_MEMBER",
      organizationId: org.id,
    });
    expect(user.organizationId).toBe(org.id);
    await expect(
      createUser(admin, {
        email: "m@example.org",
        name: "M2",
        password: "contraseña-larga",
        role: "ORG_MEMBER",
        organizationId: org.id,
      }),
    ).rejects.toBeInstanceOf(RuleError);
    const platformAdmin = await createUser(admin, {
      email: "a@example.org",
      name: "A",
      password: "contraseña-larga",
      role: "PLATFORM_ADMIN",
      organizationId: org.id, // se ignora para administradores
    });
    expect(platformAdmin.organizationId).toBeNull();
  });
});
