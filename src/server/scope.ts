import type { UserRole } from "@/generated/prisma/enums";
import { ForbiddenError } from "./errors";

/**
 * Alcance de una operación: quién la hace y sobre qué organización.
 * Todos los servicios lo reciben y filtran por organizationId con él.
 */
export interface Scope {
  userId: string;
  role: UserRole;
  organizationId: string | null;
}

export function isPlatformAdmin(scope: Scope): boolean {
  return scope.role === "PLATFORM_ADMIN";
}

/** Devuelve la organización del alcance o lanza si no tiene. */
export function requireOrganization(scope: Scope): string {
  if (!scope.organizationId) {
    throw new ForbiddenError("Esta operación requiere pertenecer a una organización.");
  }
  return scope.organizationId;
}

export function requirePlatformAdmin(scope: Scope): void {
  if (!isPlatformAdmin(scope)) {
    throw new ForbiddenError("Solo el administrador de la plataforma puede hacer esto.");
  }
}

/** Alcance de pruebas y scripts para una organización concreta. */
export function scopeForOrganization(organizationId: string, userId = "system"): Scope {
  return { userId, role: "ORG_MEMBER", organizationId };
}
