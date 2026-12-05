import { randomBytes, randomInt } from "node:crypto";

// Alfabeto Crockford base32: sin I, L, O, U para evitar confusiones al leer o
// escribir el código a mano.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const STICKER_CODE_LENGTH = 10;

/**
 * Código de pegatina: 10 caracteres base32 = 50 bits de aleatoriedad.
 * No es enumerable y cabe cómodamente en una NTAG213 junto con la URL.
 */
export function generateStickerCode(): string {
  const bytes = randomBytes(STICKER_CODE_LENGTH);
  let out = "";
  for (let i = 0; i < STICKER_CODE_LENGTH; i++) {
    // 256 % 32 === 0, así que el módulo no introduce sesgo.
    out += ALPHABET[(bytes[i] as number) % 32];
  }
  return out;
}

/** Normaliza un código leído por una persona: mayúsculas, I/L→1, O→0, sin guiones. */
export function normalizeStickerCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[-\s]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0")
    .replace(/U/g, "V");
}

const CODE_RE = new RegExp(`^[${ALPHABET}]{${STICKER_CODE_LENGTH}}$`);

export function isValidStickerCode(code: string): boolean {
  return CODE_RE.test(code);
}

/** Convierte un texto en un slug ASCII apto para URL, sin partir palabras al cortar. */
export function slugify(input: string, maxLength = 72): string {
  const full = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (full.length <= maxLength) return full;
  const cut = full.slice(0, maxLength + 1);
  const lastDash = cut.lastIndexOf("-");
  return (lastDash > 0 ? cut.slice(0, lastDash) : cut.slice(0, maxLength)).replace(/-+$/g, "");
}

const SLUG_SUFFIX_ALPHABET = "abcdefghjkmnpqrstvwxyz23456789";

/** Sufijo corto y aleatorio para evitar colisiones de slug sin exponer ids. */
export function randomSlugSuffix(length = 4): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += SLUG_SUFFIX_ALPHABET[randomInt(SLUG_SUFFIX_ALPHABET.length)];
  }
  return out;
}

export function randomKey(length = 12): string {
  return randomBytes(length).toString("base64url").slice(0, length);
}
