const TIME_ZONE = "Europe/Madrid";

/** "20 de noviembre de 2026" */
export function formatDateLong(date: Date, locale = "es-ES"): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: TIME_ZONE }).format(date);
}

/** "1:02" o "12:05" a partir de segundos. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Recorta un texto por palabra para descripciones y metadatos. */
export function excerpt(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut.slice(0, max)).replace(/[,;:.]$/, "")}…`;
}
