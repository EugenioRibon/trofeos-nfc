import {
  mediaVariantUrl,
  PUBLIC_MEDIA_BASE,
  type MediaVariant,
  type MediaVariants,
} from "./variants";

/** URLs públicas de un medio de vídeo, o null si falta alguna variante. */
export function videoUrls(
  mediaId: string,
  variants: MediaVariants,
  base: string = PUBLIC_MEDIA_BASE,
) {
  const mobile = variants["mobile"];
  const poster = variants["poster"];
  if (!mobile) return null;
  return {
    src: mediaVariantUrl(mediaId, "mobile", mobile, base),
    poster: poster ? mediaVariantUrl(mediaId, "poster", poster, base) : null,
    posterJpg: variants["poster-jpg"]
      ? mediaVariantUrl(mediaId, "poster-jpg", variants["poster-jpg"], base)
      : null,
    width: mobile.width ?? 16,
    height: mobile.height ?? 9,
  };
}

/** srcset y dimensiones de una foto a partir de sus variantes. */
export function photoSources(
  mediaId: string,
  variants: MediaVariants,
  base: string = PUBLIC_MEDIA_BASE,
) {
  const entries: Array<{ name: string; variant: MediaVariant }> = [];
  for (const name of ["w480", "w960", "w1600"]) {
    const variant = variants[name];
    if (variant?.width) entries.push({ name, variant });
  }
  const first = entries[0];
  const last = entries[entries.length - 1];
  if (!first || !last) return null;
  return {
    src: mediaVariantUrl(mediaId, first.name, first.variant, base),
    srcSet: entries
      .map((e) => `${mediaVariantUrl(mediaId, e.name, e.variant, base)} ${e.variant.width}w`)
      .join(", "),
    full: mediaVariantUrl(mediaId, last.name, last.variant, base),
    width: last.variant.width ?? 4,
    height: last.variant.height ?? 3,
  };
}

export function logoUrl(organizationId: string): string {
  return `/m/logo/${organizationId}`;
}

export function sponsorLogoUrl(sponsorId: string): string {
  return `/m/sponsor/${sponsorId}`;
}
