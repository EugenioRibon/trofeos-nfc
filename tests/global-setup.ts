import "dotenv/config";
import { execFileSync } from "node:child_process";

/** Aplica las migraciones a la base de datos de pruebas antes de todo. */
export default function globalSetup() {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) throw new Error("Falta DATABASE_URL_TEST en .env");
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testUrl },
  });
}
