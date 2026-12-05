import { z } from "zod";

// Variables de entorno validadas una sola vez. Solo en servidor.
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  DATABASE_URL_TEST: z.string().optional(),

  STORAGE_ENDPOINT: z.url(),
  STORAGE_PUBLIC_ENDPOINT: z.url().optional(),
  STORAGE_REGION: z.string().default("us-east-1"),
  STORAGE_BUCKET: z.string().min(1),
  STORAGE_ACCESS_KEY: z.string().min(1),
  STORAGE_SECRET_KEY: z.string().min(1),
  STORAGE_FORCE_PATH_STYLE: z
    .string()
    .default("true")
    .transform((v) => v === "true"),
  MEDIA_DELIVERY: z.enum(["proxy", "presigned"]).default("proxy"),

  BETTER_AUTH_SECRET: z.string().min(16),
  BETTER_AUTH_URL: z.url().default("http://localhost:3000"),

  FFMPEG_PATH: z.string().optional(),
  FFPROBE_PATH: z.string().optional(),

  RATE_LIMIT_OPENS_PER_MINUTE: z.coerce.number().int().positive().default(300),

  SEED_ADMIN_EMAIL: z.email().default("admin@trofeos.local"),
  SEED_ADMIN_PASSWORD: z.string().min(8).default("admin-trofeos-2026"),
  SEED_ORG_EMAIL: z.email().default("organizador@premiosjuridicos.local"),
  SEED_ORG_PASSWORD: z.string().min(8).default("organizador-2026"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(
      `Variables de entorno inválidas:\n${issues}\nRevisa .env (plantilla en .env.example).`,
    );
  }
  cached = parsed.data;
  return cached;
}

/** Solo para pruebas: fuerza a releer el entorno. */
export function resetEnvCache(): void {
  cached = undefined;
}
