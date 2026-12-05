import { describe, expect, it } from "vitest";
import { excerpt, formatDateLong, formatDuration } from "@/lib/format";

describe("formato", () => {
  it("fecha larga en español y zona de Madrid", () => {
    expect(formatDateLong(new Date("2026-11-20T23:30:00Z"))).toBe("21 de noviembre de 2026");
  });
  it("duración m:ss", () => {
    expect(formatDuration(62)).toBe("1:02");
    expect(formatDuration(725.4)).toBe("12:05");
    expect(formatDuration(0)).toBe("0:00");
  });
  it("extracto por palabra con puntos suspensivos", () => {
    const text =
      "Por cuatro décadas de servicio a la jurisdicción, una jurisprudencia que ha dado forma al derecho.";
    const out = excerpt(text, 60);
    expect(out.length).toBeLessThanOrEqual(61);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/,…$/);
    expect(excerpt("corto", 60)).toBe("corto");
  });
});
