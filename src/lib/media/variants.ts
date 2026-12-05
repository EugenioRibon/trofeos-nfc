import { z } from "zod";

// Forma del campo JSON Media.variants: nombre de variante → objeto almacenado.
export const variantSchema = z.object({
  key: z.string().min(1),
  contentType: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  bytes: z.number().int().nonnegative().optional(),
});

export const variantsSchema = z.record(z.string(), variantSchema);

export type MediaVariant = z.infer<typeof variantSchema>;
export type MediaVariants = z.infer<typeof variantsSchema>;

export const VIDEO_VARIANTS = { mobile: "mobile", poster: "poster" } as const;
export const PHOTO_VARIANTS = { w480: "w480", w960: "w960", w1600: "w1600" } as const;
export const PHOTO_WIDTHS: Record<keyof typeof PHOTO_VARIANTS, number> = {
  w480: 480,
  w960: 960,
  w1600: 1600,
};

export function parseVariants(value: unknown): MediaVariants {
  const parsed = variantsSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

/** Sufijo aleatorio de la clave, usado como versión en la URL para la caché. */
export function variantVersion(variant: MediaVariant): string {
  const m = /-([A-Za-z0-9_-]{6})\.[a-z0-9]+$/.exec(variant.key);
  return m?.[1] ?? "0";
}

export const PUBLIC_MEDIA_BASE = "/m";
export const PANEL_MEDIA_BASE = "/panel/m";

/** URL de una variante: pública por /m/... o privada por /panel/m/... (ver docs/decisiones.md). */
export function mediaVariantUrl(
  mediaId: string,
  name: string,
  variant: MediaVariant,
  base: string = PUBLIC_MEDIA_BASE,
): string {
  return `${base}/media/${mediaId}/${name}?v=${variantVersion(variant)}`;
}
