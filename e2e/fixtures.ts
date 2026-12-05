import { execFile } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

export const ORG_EMAIL = process.env.SEED_ORG_EMAIL ?? "organizador@premiosjuridicos.local";
export const ORG_PASSWORD = process.env.SEED_ORG_PASSWORD ?? "organizador-2026";

/** Archivos de prueba generados al vuelo: un vídeo corto y dos fotos. */
export async function makeFixtures(): Promise<{ video: string; photos: string[] }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "trofeos-e2e-"));
  const ffmpeg = require("ffmpeg-static") as string;
  const video = path.join(dir, "discurso.mp4");
  await execFileAsync(ffmpeg, [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=s=640x360:d=3",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:duration=3",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    video,
  ]);
  const sharp = (await import("sharp")).default;
  const photos: string[] = [];
  for (const [i, color] of [
    { r: 60, g: 40, b: 20 },
    { r: 20, g: 40, b: 60 },
  ].entries()) {
    const file = path.join(dir, `foto-${i + 1}.jpg`);
    await sharp({ create: { width: 800, height: 600, channels: 3, background: color } })
      .jpeg()
      .toFile(file);
    photos.push(file);
  }
  return { video, photos };
}
