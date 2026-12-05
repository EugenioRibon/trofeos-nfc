import { describe, expect, it } from "vitest";
import {
  generateStickerCode,
  isValidStickerCode,
  normalizeStickerCode,
  randomSlugSuffix,
  slugify,
  STICKER_CODE_LENGTH,
} from "@/lib/codes";

describe("códigos de pegatina", () => {
  it("genera códigos válidos del alfabeto Crockford", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateStickerCode();
      expect(code).toHaveLength(STICKER_CODE_LENGTH);
      expect(isValidStickerCode(code)).toBe(true);
      expect(code).not.toMatch(/[ILOU]/);
    }
  });

  it("no repite códigos en una muestra grande", () => {
    const set = new Set(Array.from({ length: 5000 }, () => generateStickerCode()));
    expect(set.size).toBe(5000);
  });

  it("normaliza códigos escritos a mano", () => {
    expect(normalizeStickerCode(" 2sxy-dqvc t0 ")).toBe("2SXYDQVCT0");
    expect(normalizeStickerCode("il1o0u")).toBe("11100V");
  });

  it("rechaza códigos de longitud o alfabeto incorrectos", () => {
    expect(isValidStickerCode("ABC")).toBe(false);
    expect(isValidStickerCode("2SXYDQVCTO")).toBe(false); // contiene O
  });
});

describe("slugs", () => {
  it("convierte texto con acentos y signos", () => {
    expect(slugify("Premio a la Trayectoria Jurídica · Carmen Olivares")).toBe(
      "premio-a-la-trayectoria-juridica-carmen-olivares",
    );
  });

  it("corta sin partir palabras", () => {
    const slug = slugify("una frase bastante larga con muchas palabras para probar el corte", 30);
    expect(slug.length).toBeLessThanOrEqual(30);
    expect(slug).toBe("una-frase-bastante-larga-con");
  });

  it("el sufijo aleatorio evita caracteres ambiguos", () => {
    expect(randomSlugSuffix(6)).toMatch(/^[abcdefghjkmnpqrstvwxyz23456789]{6}$/);
  });
});
