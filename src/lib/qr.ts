import QRCode from "qrcode";
import { zipSync, strToU8 } from "fflate";

/** URL que lleva el QR: la misma ruta que la pegatina NFC, con origen qr. */
export function stickerUrl(appUrl: string, code: string, source: "nfc" | "qr" = "nfc"): string {
  const base = appUrl.replace(/\/$/, "");
  return source === "qr" ? `${base}/t/${code}?o=qr` : `${base}/t/${code}`;
}

const QR_OPTIONS = { errorCorrectionLevel: "M" as const, margin: 2 };

/** PNG del QR, 1024 px: suficiente para imprimir a 3 cm con nitidez. */
export async function qrPng(url: string, width = 1024): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    ...QR_OPTIONS,
    type: "png",
    width,
    color: { dark: "#000000", light: "#ffffff" },
  });
}

/** SVG del QR para la hoja imprimible (vectorial, sin peso). */
export async function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { ...QR_OPTIONS, type: "svg" });
}

/** ZIP con un PNG por pegatina, nombrado por código, más un índice CSV. */
export async function qrZip(
  appUrl: string,
  stickers: { code: string; awardTitle?: string | null; recipientName?: string | null }[],
): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const csv = ["codigo;url;premio;premiado"];
  for (const s of stickers) {
    const url = stickerUrl(appUrl, s.code, "qr");
    files[`${s.code}.png`] = new Uint8Array(await qrPng(url));
    csv.push([s.code, url, s.awardTitle ?? "", s.recipientName ?? ""].join(";"));
  }
  files["indice.csv"] = strToU8(`﻿${csv.join("\n")}\n`);
  return zipSync(files, { level: 0 });
}
