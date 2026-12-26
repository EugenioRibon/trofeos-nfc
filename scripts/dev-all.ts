import { spawn, execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import { config as loadEnv } from "dotenv";

// Sin .env todavía: se genera con las credenciales locales antes de leerlo.
if (!existsSync(".env")) {
  console.log("▶ no hay .env: generándolo (npm run env:init)");
  execFileSync("npx", ["tsx", "scripts/env-init.ts"], { stdio: "inherit" });
}
loadEnv();

/**
 * Un solo comando para desarrollo: levanta Docker, aplica migraciones,
 * siembra datos si la base está vacía y arranca web y worker.
 */

function run(cmd: string, args: string[]) {
  execFileSync(cmd, args, { stdio: "inherit" });
}

function waitForTcp(host: string, port: number, timeoutMs: number): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.createConnection({ host, port });
      socket.once("connect", () => {
        socket.end();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs) reject(new Error(`No responde ${host}:${port}`));
        else setTimeout(attempt, 500);
      });
    };
    attempt();
  });
}

async function waitForHttp(url: string, timeoutMs: number): Promise<void> {
  const started = Date.now();
  for (;;) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // aún no responde
    }
    if (Date.now() - started > timeoutMs) throw new Error(`No responde ${url}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

function hostPort(url: string): { host: string; port: number } {
  const u = new URL(url);
  return { host: u.hostname, port: Number(u.port || 5432) };
}

async function main() {
  const dbUrl = process.env.DATABASE_URL ?? "";
  const storageUrl = process.env.STORAGE_ENDPOINT ?? "http://localhost:9000";

  console.log("▶ docker compose up -d");
  run("docker", ["compose", "up", "-d"]);

  console.log("▶ esperando a Postgres y al almacenamiento…");
  const pg = hostPort(dbUrl);
  await waitForTcp(pg.host, pg.port, 60_000);
  await waitForHttp(`${storageUrl.replace(/\/$/, "")}/health/ready`, 60_000);

  console.log("▶ prisma generate + migrate deploy");
  run("npx", ["prisma", "generate"]);
  run("npx", ["prisma", "migrate", "deploy"]);

  console.log("▶ bucket");
  run("npx", ["tsx", "scripts/storage-init.ts"]);

  const { db } = await import("@/lib/db");
  const orgs = await db.organization.count();
  await db.$disconnect();
  if (orgs === 0) {
    console.log("▶ base vacía: cargando datos de ejemplo");
    run("npx", ["tsx", "prisma/seed.ts"]);
  } else {
    console.log("▶ datos existentes; `npm run db:seed` recarga los de ejemplo");
  }

  console.log("▶ arrancando web (next dev) y worker");
  const children = [
    spawn("npx", ["next", "dev"], { stdio: "inherit", env: process.env }),
    spawn("npx", ["tsx", "watch", "--clear-screen=false", "worker/index.ts"], {
      stdio: "inherit",
      env: process.env,
    }),
  ];
  const stop = () => {
    for (const c of children) c.kill("SIGINT");
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  await Promise.all(children.map((c) => new Promise((r) => c.on("exit", r))));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
