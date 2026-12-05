import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { resolveFfmpegBinaries } from "@/lib/video/ffmpeg-local";

const execFileAsync = promisify(execFile);

/** Carpeta de caché para no regenerar los archivos en cada seed. */
export const SEED_CACHE_DIR = path.resolve(process.cwd(), ".seed-cache");

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Logo cuadrado de la organización: monograma sobre fondo oscuro. */
export async function makeLogo(file: string, initials: string, accent: string): Promise<string> {
  const out = path.join(SEED_CACHE_DIR, file);
  if (existsSync(out)) return out;
  await mkdir(SEED_CACHE_DIR, { recursive: true });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="48" fill="#121214"/>
    <circle cx="256" cy="256" r="200" fill="none" stroke="${accent}" stroke-width="6"/>
    <text x="256" y="292" text-anchor="middle" font-family="Georgia, serif" font-size="150" fill="${accent}">${escapeXml(initials)}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
  return out;
}

/** Logo horizontal de patrocinador: nombre en texto sobre fondo claro. */
export async function makeSponsorLogo(file: string, name: string): Promise<string> {
  const out = path.join(SEED_CACHE_DIR, file);
  if (existsSync(out)) return out;
  await mkdir(SEED_CACHE_DIR, { recursive: true });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200" viewBox="0 0 600 200">
    <rect width="600" height="200" fill="#f4f1ea"/>
    <text x="300" y="118" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="#1a1a1a">${escapeXml(name)}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
  return out;
}

const PHOTO_PALETTES = [
  ["#1b1a17", "#4a3b22"],
  ["#15161a", "#2d3a4a"],
  ["#1a1612", "#5a4a2e"],
  ["#141414", "#3b2f2f"],
];

/** Foto de la entrega: degradado cálido con un pie de texto. */
export async function makePhoto(file: string, caption: string, index: number): Promise<string> {
  const out = path.join(SEED_CACHE_DIR, file);
  if (existsSync(out)) return out;
  await mkdir(SEED_CACHE_DIR, { recursive: true });
  const [c0, c1] = PHOTO_PALETTES[index % PHOTO_PALETTES.length] as [string, string];
  const w = 1800;
  const h = index % 3 === 0 ? 2400 : 1200; // alguna en vertical
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/>
      </linearGradient>
      <radialGradient id="l" cx="${30 + ((index * 17) % 40)}%" cy="35%" r="60%">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.18"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>
    <rect width="${w}" height="${h}" fill="url(#l)"/>
    <text x="${w / 2}" y="${h - 90}" text-anchor="middle" font-family="Georgia, serif" font-size="56" fill="#e8dcc4" opacity="0.85">${escapeXml(caption)}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toFile(out);
  return out;
}

/**
 * Vídeo de discurso de muestra: degradado en movimiento con un tono grave de
 * fondo, 20 s a 1080p. Suficiente para probar el procesado y la reproducción.
 */
export async function makeVideo(file: string, seed: number, seconds = 20): Promise<string> {
  const out = path.join(SEED_CACHE_DIR, file);
  if (existsSync(out)) return out;
  await mkdir(SEED_CACHE_DIR, { recursive: true });
  const { ffmpeg } = resolveFfmpegBinaries();
  const colors = ["0x0b0b0c", "0x3a2d1a", "0x101012", "0x4b3a1f"];
  const c = (i: number) => colors[(seed + i) % colors.length];
  // Audio audible en un altavoz de móvil: acorde suave con un pulso lento,
  // en torno a -14 dB. Los tonos graves y flojos no se oyen en un teléfono.
  const audio =
    "aevalsrc=" +
    "'(0.22*sin(440*2*PI*t)+0.12*sin(660*2*PI*t)+0.08*sin(880*2*PI*t))*(0.65+0.35*sin(2*PI*t/2.5))'" +
    `:s=44100:d=${seconds}`;
  await execFileAsync(ffmpeg, [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `gradients=s=1920x1080:d=${seconds}:speed=0.015:c0=${c(0)}:c1=${c(1)}:c2=${c(2)}:c3=${c(3)}:nb_colors=4`,
    "-f",
    "lavfi",
    "-i",
    audio,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "22",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    out,
  ]);
  return out;
}
