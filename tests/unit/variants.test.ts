import { describe, expect, it } from "vitest";
import { mediaVariantUrl, parseVariants, variantVersion } from "@/lib/media/variants";

describe("variantes de medios", () => {
  it("ignora JSON con forma incorrecta", () => {
    expect(parseVariants({ mobile: { nope: 1 } })).toEqual({});
    expect(parseVariants(null)).toEqual({});
  });

  it("extrae la versión de la clave y construye la URL", () => {
    const v = { key: "org/o/awards/a/media/m/mobile-Ab12_x.mp4", contentType: "video/mp4" };
    expect(variantVersion(v)).toBe("Ab12_x");
    expect(mediaVariantUrl("m", "mobile", v)).toBe("/m/media/m/mobile?v=Ab12_x");
  });
});
