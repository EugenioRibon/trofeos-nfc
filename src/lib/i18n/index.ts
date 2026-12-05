import { es, type Dictionary } from "./es";

export type Locale = "es";

const dictionaries: Record<Locale, Dictionary> = { es };

export const DEFAULT_LOCALE: Locale = "es";

/** Diccionario del idioma activo. Hoy solo español. */
export function getDictionary(locale: Locale = DEFAULT_LOCALE): Dictionary {
  return dictionaries[locale];
}

/** Atajo para componentes de servidor y cliente. */
export const t = getDictionary();

export type { Dictionary };
