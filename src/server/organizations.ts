import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import { ForbiddenError, NotFoundError, RuleError } from "./errors";
import { requireOrganization, requirePlatformAdmin, type Scope } from "./scope";
import type { OrganizationInput, UserInput } from "./schemas/organizations";
import type { z } from "zod";
import type { organizationBrandingSchema } from "./schemas/organizations";

// ---- Administración de plataforma -----------------------------------------

export async function listOrganizations(scope: Scope) {
  requirePlatformAdmin(scope);
  return db.organization.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { users: true, events: true, stickers: true } } },
  });
}

export async function createOrganization(scope: Scope, input: OrganizationInput) {
  requirePlatformAdmin(scope);
  const clash = await db.organization.findUnique({ where: { slug: input.slug } });
  if (clash) throw new RuleError("Ya existe una organización con ese identificador.", "SLUG_TAKEN");
  return db.organization.create({
    data: {
      name: input.name,
      slug: input.slug,
      accentColor: input.accentColor,
      logoKey: input.logoKey ?? null,
    },
  });
}

export async function updateOrganization(
  scope: Scope,
  organizationId: string,
  input: OrganizationInput,
) {
  requirePlatformAdmin(scope);
  const clash = await db.organization.findFirst({
    where: { slug: input.slug, NOT: { id: organizationId } },
  });
  if (clash) throw new RuleError("Ya existe una organización con ese identificador.", "SLUG_TAKEN");
  return db.organization.update({
    where: { id: organizationId },
    data: {
      name: input.name,
      slug: input.slug,
      accentColor: input.accentColor,
      logoKey: input.logoKey ?? null,
    },
  });
}

export async function listUsers(scope: Scope) {
  requirePlatformAdmin(scope);
  return db.user.findMany({
    orderBy: [{ organizationId: "asc" }, { email: "asc" }],
    include: { organization: { select: { id: true, name: true } } },
  });
}

/**
 * Alta de usuario con contraseña. Se escribe directamente en las tablas de
 * Better Auth (usuario + cuenta "credential") porque el alta pública está
 * desactivada.
 */
export async function createUser(scope: Scope, input: UserInput) {
  requirePlatformAdmin(scope);
  return createUserInternal(input);
}

export async function createUserInternal(input: UserInput) {
  if (input.role === "ORG_MEMBER" && !input.organizationId) {
    throw new RuleError("Un miembro de organización necesita organización.", "ORG_REQUIRED");
  }
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) throw new RuleError("Ya existe un usuario con ese correo.", "EMAIL_TAKEN");
  const passwordHash = await hashPassword(input.password);
  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        name: input.name,
        emailVerified: true,
        role: input.role,
        organizationId: input.role === "PLATFORM_ADMIN" ? null : (input.organizationId ?? null),
      },
    });
    // Mismo formato que crea Better Auth al registrar con contraseña.
    await tx.account.create({
      data: {
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: passwordHash,
      },
    });
    return user;
  });
}

// ---- Organización propia ---------------------------------------------------

export async function getOwnOrganization(scope: Scope) {
  const organizationId = requireOrganization(scope);
  const org = await db.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new NotFoundError("Organización no encontrada.");
  return org;
}

export async function updateOwnBranding(
  scope: Scope,
  input: z.infer<typeof organizationBrandingSchema>,
) {
  const organizationId = requireOrganization(scope);
  return db.organization.update({
    where: { id: organizationId },
    data: { name: input.name, accentColor: input.accentColor, logoKey: input.logoKey ?? null },
  });
}

// ---- Logos --------------------------------------------------------------------

import { getStorage } from "@/lib/storage";
import { extensionForMime, organizationLogoKey, sponsorLogoKey } from "@/lib/storage/keys";
import type { logoUploadRequestSchema } from "./schemas/uploads";

/** URL firmada para subir el logo de un patrocinador. La clave se guarda con el evento. */
export async function requestSponsorLogoUpload(
  scope: Scope,
  input: z.infer<typeof logoUploadRequestSchema>,
) {
  const organizationId = requireOrganization(scope);
  const extension = extensionForMime(input.mimeType);
  if (!extension) throw new RuleError("Formato no admitido.", "UNSUPPORTED_MIME");
  const key = sponsorLogoKey({ organizationId, extension });
  const upload = await getStorage().createUploadUrl(key, { contentType: input.mimeType });
  return { key, upload };
}

/** URL firmada para el logo de la propia organización. */
export async function requestOrganizationLogoUpload(
  scope: Scope,
  input: z.infer<typeof logoUploadRequestSchema>,
) {
  const organizationId = requireOrganization(scope);
  const extension = extensionForMime(input.mimeType);
  if (!extension) throw new RuleError("Formato no admitido.", "UNSUPPORTED_MIME");
  const key = organizationLogoKey(organizationId, extension);
  const upload = await getStorage().createUploadUrl(key, { contentType: input.mimeType });
  return { key, upload };
}

/** Comprueba que una clave de logo pertenece a la organización (evita referenciar archivos ajenos). */
export function assertLogoKeyOwned(organizationId: string, key: string): void {
  if (!key.startsWith(`org/${organizationId}/`))
    throw new ForbiddenError("Clave de archivo no válida.");
}
