import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import type { Scope } from "@/server/scope";
import { UnauthorizedError, ForbiddenError } from "@/server/errors";

export interface SessionInfo {
  scope: Scope;
  user: { id: string; name: string; email: string };
}

/** Sesión actual o null. Siempre contra la base de datos: sin caché en cookie. */
export async function getSessionInfo(): Promise<SessionInfo | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = session.user as typeof session.user & {
    role?: string;
    organizationId?: string | null;
  };
  return {
    scope: {
      userId: user.id,
      role: (user.role as UserRole | undefined) ?? "ORG_MEMBER",
      organizationId: user.organizationId ?? null,
    },
    user: { id: user.id, name: user.name, email: user.email },
  };
}

/** Para páginas: redirige al acceso si no hay sesión. */
export async function requireSessionInfo(next = "/panel"): Promise<SessionInfo> {
  const info = await getSessionInfo();
  if (!info) redirect(`/acceso?next=${encodeURIComponent(next)}`);
  return info;
}

/** Para acciones de servidor: lanza en lugar de redirigir. */
export async function requireScope(): Promise<Scope> {
  const info = await getSessionInfo();
  if (!info) throw new UnauthorizedError();
  return info.scope;
}

/** Miembro de organización: el panel exige pertenecer a una. */
export async function requireOrganizationScope(): Promise<Scope> {
  const scope = await requireScope();
  if (!scope.organizationId)
    throw new ForbiddenError("El panel es para miembros de una organización.");
  return scope;
}
