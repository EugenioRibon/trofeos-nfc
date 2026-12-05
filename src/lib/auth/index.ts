import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";

const env = getEnv();

/**
 * Autenticación con Better Auth: email y contraseña, sesiones en base de
 * datos con cookie segura, y campos propios (rol y organización) en el
 * usuario. No hay alta pública: los usuarios los crea el administrador.
 */
export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  // Orígenes desde los que se acepta iniciar sesión: la URL pública (túnel
  // HTTPS al probar con móvil) y localhost en desarrollo.
  trustedOrigins: Array.from(new Set([env.APP_URL, env.BETTER_AUTH_URL, "http://localhost:3000"])),
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    // El alta pública queda fuera de alcance; la ruta de registro se bloquea.
    disableSignUp: true,
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "ORG_MEMBER", input: false },
      organizationId: { type: "string", required: false, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    useSecureCookies: env.APP_URL.startsWith("https://"),
  },
  // Límite de intentos de Better Auth (3 inicios de sesión por IP cada 10 s).
  // Solo en producción: en desarrollo y pruebas estorba y no protege nada.
  rateLimit: { enabled: env.NODE_ENV === "production" },
  plugins: [nextCookies()],
});

export type Auth = typeof auth;
