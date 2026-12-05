import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { qrPng, qrSvg, qrZip, stickerUrl } from "@/lib/qr";

describe("QR", () => {
  it("construye la URL de la pegatina con origen qr", () => {
    expect(stickerUrl("https://ejemplo.es/", "ABC123DEF4", "qr")).toBe(
      "https://ejemplo.es/t/ABC123DEF4?o=qr",
    );
    expect(stickerUrl("https://ejemplo.es", "ABC123DEF4")).toBe("https://ejemplo.es/t/ABC123DEF4");
  });

  it("genera PNG y SVG", async () => {
    const png = await qrPng("https://ejemplo.es/t/ABC123DEF4?o=qr", 256);
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    const svg = await qrSvg("https://ejemplo.es/t/ABC123DEF4?o=qr");
    expect(svg).toContain("<svg");
    expect(svg).toContain("<path");
  });

  it("el ZIP contiene un PNG por código y un índice", async () => {
    const zip = await qrZip("https://ejemplo.es", [
      { code: "AAAAAAAAAA", awardTitle: "Premio", recipientName: "Ana" },
      { code: "BBBBBBBBBB" },
    ]);
    const files = unzipSync(zip);
    expect(Object.keys(files).sort()).toEqual(["AAAAAAAAAA.png", "BBBBBBBBBB.png", "indice.csv"]);
    const csv = strFromU8(files["indice.csv"]!);
    expect(csv).toContain("AAAAAAAAAA;https://ejemplo.es/t/AAAAAAAAAA?o=qr;Premio;Ana");
    expect(csv).toContain("BBBBBBBBBB;https://ejemplo.es/t/BBBBBBBBBB?o=qr;;");
  });
});
