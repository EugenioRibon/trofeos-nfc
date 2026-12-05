import { Readable } from "node:stream";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getStorage } from "@/lib/storage";
import { getDeliverableMedia } from "./public";

/**
 * Entrega pública de archivos del almacenamiento a través de la app.
 * Resuelve una ruta /m/... a una clave del bucket solo si el recurso puede
 * mostrarse: variantes de medios de premios publicados, logos de organización
 * y de patrocinadores. Ver docs/decisiones.md.
 */

const CACHE_CONTROL = "public, max-age=86400";

export type DeliveryTarget = { key: string; contentType: string } | null;

export async function resolveDeliveryPath(segments: string[]): Promise<DeliveryTarget> {
  const [kind, id, variant] = segments;
  if (!kind || !id) return null;

  if (kind === "media" && variant) {
    const media = await getDeliverableMedia(id);
    const v = media?.variants[variant];
    return v ? { key: v.key, contentType: v.contentType } : null;
  }

  if (kind === "logo") {
    const org = await db.organization.findUnique({ where: { id }, select: { logoKey: true } });
    return org?.logoKey ? { key: org.logoKey, contentType: contentTypeFromKey(org.logoKey) } : null;
  }

  if (kind === "sponsor") {
    const sponsor = await db.sponsor.findUnique({ where: { id }, select: { logoKey: true } });
    return sponsor?.logoKey
      ? { key: sponsor.logoKey, contentType: contentTypeFromKey(sponsor.logoKey) }
      : null;
  }

  return null;
}

function contentTypeFromKey(key: string): string {
  const ext = key.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    svg: "image/svg+xml",
    mp4: "video/mp4",
  };
  return (ext && map[ext]) || "application/octet-stream";
}

/** Construye la respuesta HTTP para un recurso ya autorizado. */
export async function buildDeliveryResponse(
  request: Request,
  target: NonNullable<DeliveryTarget>,
  opts: { cacheControl?: string } = {},
): Promise<Response> {
  const env = getEnv();
  const storage = getStorage();

  if (env.MEDIA_DELIVERY === "presigned") {
    const url = await storage.createDownloadUrl(target.key, { expiresInSec: 600 });
    return Response.redirect(url, 302);
  }

  const range = request.headers.get("range") ?? undefined;
  const obj = await storage.getObject(target.key, { range });
  if (!obj) return new Response(null, { status: 404 });

  const headers = new Headers({
    "Content-Type": obj.contentType ?? target.contentType,
    "Cache-Control": opts.cacheControl ?? CACHE_CONTROL,
    "Accept-Ranges": "bytes",
  });
  if (obj.contentLength !== undefined) headers.set("Content-Length", String(obj.contentLength));
  if (obj.etag) headers.set("ETag", obj.etag);
  if (obj.lastModified) headers.set("Last-Modified", obj.lastModified.toUTCString());
  if (obj.contentRange) headers.set("Content-Range", obj.contentRange);

  const status = obj.contentRange ? 206 : 200;
  if (request.method === "HEAD") {
    obj.body.destroy();
    return new Response(null, { status, headers });
  }
  return new Response(Readable.toWeb(obj.body) as ReadableStream, { status, headers });
}
