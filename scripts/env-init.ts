import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Crea .env a partir de .env.example: las credenciales de Postgres y del
 * almacenamiento se leen de docker-compose.yml (son las de los contenedores
 * locales) y el secreto de sesión y las contraseñas de ejemplo se generan al
 * azar. Así el repositorio no contiene ninguna credencial, ni siquiera de
 * desarrollo. Con --force sobrescribe un .env existente.
 */

function composeValue(compose: string, key: string): string {
  const m = new RegExp(`^\\s*${key}:\\s*"?([^"\\n]+)"?\\s*$`, "m").exec(compose);
  if (!m?.[1]) throw new Error(`No encuentro ${key} en docker-compose.yml`);
  return m[1].trim();
}

function secret(bytes: number): string {
  return randomBytes(bytes).toString("base64url");
}

const force = process.argv.includes("--force");
if (existsSync(".env") && !force) {
  console.log(".env ya existe; usa `npm run env:init -- --force` para regenerarlo.");
  process.exit(0);
}

const compose = readFileSync("docker-compose.yml", "utf8");
const pgUser = composeValue(compose, "POSTGRES_USER");
const pgPassword = composeValue(compose, "POSTGRES_PASSWORD");
const pgDb = composeValue(compose, "POSTGRES_DB");
const values: Record<string, string> = {
  DATABASE_URL: `postgresql://${pgUser}:${pgPassword}@localhost:5432/${pgDb}`,
  DATABASE_URL_TEST: `postgresql://${pgUser}:${pgPassword}@localhost:5432/${pgDb}_test`,
  STORAGE_ACCESS_KEY: composeValue(compose, "RUSTFS_ACCESS_KEY"),
  STORAGE_SECRET_KEY: composeValue(compose, "RUSTFS_SECRET_KEY"),
  BETTER_AUTH_SECRET: secret(32),
  SEED_ADMIN_PASSWORD: `admin-${secret(9)}`,
  SEED_ORG_PASSWORD: `organizador-${secret(9)}`,
};

const template = readFileSync(".env.example", "utf8");
const out = template
  .split("\n")
  .map((line) => {
    const m = /^([A-Z0-9_]+)=$/.exec(line);
    return m && values[m[1]!] !== undefined ? `${m[1]}=${values[m[1]!]}` : line;
  })
  .join("\n");
writeFileSync(".env", out, { mode: 0o600 });
console.log(".env creado. Usuarios de ejemplo (el seed los imprime también):");
console.log(
  `  ${process.env.SEED_ADMIN_EMAIL ?? "admin@trofeos.local"} / ${values.SEED_ADMIN_PASSWORD}`,
);
console.log(
  `  ${process.env.SEED_ORG_EMAIL ?? "organizador@premiosjuridicos.local"} / ${values.SEED_ORG_PASSWORD}`,
);
