import type { DeviceOs, DeviceType } from "@/generated/prisma/enums";

export interface DeviceInfo {
  deviceType: DeviceType;
  deviceOs: DeviceOs;
}

/**
 * Clasifica el dispositivo a partir del User-Agent sin guardar el User-Agent.
 * Solo se conserva el tipo y el sistema, suficientes para la actividad.
 */
export function classifyDevice(userAgent: string | null | undefined): DeviceInfo {
  const ua = (userAgent ?? "").toLowerCase();
  if (!ua) return { deviceType: "OTHER", deviceOs: "OTHER" };

  const isIpad = ua.includes("ipad") || (ua.includes("macintosh") && ua.includes("mobile"));
  const isIos = ua.includes("iphone") || ua.includes("ipod") || isIpad;
  const isAndroid = ua.includes("android");

  const deviceOs: DeviceOs = isIos ? "IOS" : isAndroid ? "ANDROID" : "OTHER";

  let deviceType: DeviceType;
  if (isIpad || (isAndroid && !ua.includes("mobile"))) {
    deviceType = "TABLET";
  } else if (isIos || isAndroid || ua.includes("mobile")) {
    deviceType = "MOBILE";
  } else if (
    ua.includes("windows") ||
    ua.includes("macintosh") ||
    ua.includes("linux") ||
    ua.includes("cros")
  ) {
    deviceType = "DESKTOP";
  } else {
    deviceType = "OTHER";
  }

  return { deviceType, deviceOs };
}

const BOT_PATTERNS = [
  "bot",
  "crawler",
  "spider",
  "facebookexternalhit",
  "whatsapp",
  "telegram",
  "slack",
  "discord",
  "twitterbot",
  "linkedin",
  "preview",
  "headlesschrome",
  "curl/",
  "wget/",
  "python-requests",
];

/**
 * Rastreadores y vistas previas de mensajería (WhatsApp, iMessage…) siguen
 * el enlace al compartirlo; se redirigen pero no cuentan como apertura.
 */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  const ua = (userAgent ?? "").toLowerCase();
  if (!ua) return true;
  return BOT_PATTERNS.some((p) => ua.includes(p));
}
