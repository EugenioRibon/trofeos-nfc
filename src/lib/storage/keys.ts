import { randomKey } from "@/lib/codes";

// Disposición de claves en el bucket. Todo cuelga de la organización para que
// un borrado o una migración por cliente sea un prefijo.

export function mediaOriginalKey(args: {
  organizationId: string;
  awardId: string;
  mediaId: string;
  extension: string;
}): string {
  return `org/${args.organizationId}/awards/${args.awardId}/media/${args.mediaId}/original.${args.extension}`;
}

export function mediaVariantKey(args: {
  organizationId: string;
  awardId: string;
  mediaId: string;
  variant: string;
  extension: string;
}): string {
  // Sufijo aleatorio: cada reprocesado produce claves nuevas y las cachés no
  // sirven versiones antiguas.
  return `org/${args.organizationId}/awards/${args.awardId}/media/${args.mediaId}/${args.variant}-${randomKey(6)}.${args.extension}`;
}

export function organizationLogoKey(organizationId: string, extension: string): string {
  return `org/${organizationId}/logo/${randomKey(8)}.${extension}`;
}

export function sponsorLogoKey(args: { organizationId: string; extension: string }): string {
  return `org/${args.organizationId}/sponsor-logos/${randomKey(8)}.${args.extension}`;
}

/** Devuelve la organización propietaria de una clave, o null si no sigue el formato. */
export function organizationIdFromKey(key: string): string | null {
  const m = /^org\/([^/]+)\//.exec(key);
  return m?.[1] ?? null;
}

export function extensionForMime(mime: string): string | null {
  const map: Record<string, string> = {
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
    "video/x-m4v": "m4v",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/svg+xml": "svg",
  };
  return map[mime] ?? null;
}
