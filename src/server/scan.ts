import { classifyDevice, isBotUserAgent } from "@/lib/device";
import type { RateLimiter } from "@/lib/rate-limit";
import type { OpenInput } from "./opens";
import { resolveStickerByCode } from "./stickers";

/**
 * Flujo de /t/[codigo]: decide la respuesta y qué apertura registrar.
 * No toca la red ni escribe: así la ruta puede registrar la apertura con
 * after() sin retrasar la redirección, y la lógica se prueba sin servidor.
 */

export interface ScanRequest {
  code: string;
  /** Valor del parámetro ?o= (qr) o null. */
  origin: string | null;
  userAgent: string | null;
  ip: string;
}

export type ScanOutcome =
  | { kind: "redirect"; location: string; open: OpenInput | null }
  | { kind: "unavailable"; open: OpenInput | null }
  | { kind: "rate_limited" };

export const UNAVAILABLE_PATH = "/no-disponible";

export async function handleScan(request: ScanRequest, limiter: RateLimiter): Promise<ScanOutcome> {
  if (!limiter.allow(request.ip)) return { kind: "rate_limited" };

  const resolution = await resolveStickerByCode(request.code);
  const source = request.origin?.toLowerCase() === "qr" ? "QR" : "NFC";
  const countable = !isBotUserAgent(request.userAgent);

  const openFor = (stickerId: string | null, awardId: string | null): OpenInput | null => {
    if (!stickerId || !countable) return null;
    return { stickerId, awardId, source, ...classifyDevice(request.userAgent) };
  };

  if (resolution.kind === "redirect") {
    return {
      kind: "redirect",
      location: `/p/${resolution.slug}`,
      open: openFor(resolution.stickerId, resolution.awardId),
    };
  }
  // Pegatina conocida pero sin premio publicado: se registra el intento sin premio.
  return { kind: "unavailable", open: openFor(resolution.stickerId, null) };
}

/** IP del cliente: la primera de X-Forwarded-For detrás de un proxy, o la directa. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip") ?? "local";
}
