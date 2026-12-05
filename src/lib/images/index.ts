import path from "node:path";
import sharp from "sharp";
import { PHOTO_WIDTHS } from "@/lib/media/variants";

export interface PhotoVariantFile {
  name: string;
  path: string;
  width: number;
  height: number;
  contentType: string;
}

export interface PhotoProcessResult {
  width: number;
  height: number;
  variants: PhotoVariantFile[];
}

/**
 * Genera versiones WebP de la foto en varios anchos. Respeta la orientación
 * EXIF y nunca amplía por encima del original.
 */
export async function processPhoto(
  inputPath: string,
  workDir: string,
): Promise<PhotoProcessResult> {
  const base = sharp(inputPath, { failOn: "none" }).rotate();
  const meta = await base.metadata();
  const srcW = meta.width ?? 0;
  const srcH = meta.height ?? 0;
  if (!srcW || !srcH) throw new Error("No se pudo leer la imagen.");

  const variants: PhotoVariantFile[] = [];
  for (const [name, maxWidth] of Object.entries(PHOTO_WIDTHS)) {
    const outPath = path.join(workDir, `${name}.webp`);
    const info = await base
      .clone()
      .resize({ width: Math.min(maxWidth, srcW), withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(outPath);
    variants.push({
      name,
      path: outPath,
      width: info.width,
      height: info.height,
      contentType: "image/webp",
    });
  }
  // Orientación aplicada: si venía girada, el ancho/alto efectivos se intercambian.
  const rotated = (meta.orientation ?? 1) >= 5;
  return { width: rotated ? srcH : srcW, height: rotated ? srcW : srcH, variants };
}

/** Convierte el póster JPEG también a WebP para la página; el JPEG queda para Open Graph. */
export async function posterToWebp(
  inputPath: string,
  outPath: string,
): Promise<{ width: number; height: number }> {
  const info = await sharp(inputPath).webp({ quality: 82 }).toFile(outPath);
  return { width: info.width, height: info.height };
}
