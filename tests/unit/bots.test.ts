import { describe, expect, it } from "vitest";
import { isBotUserAgent } from "@/lib/device";

describe("isBotUserAgent", () => {
  it("detecta vistas previas y rastreadores", () => {
    expect(isBotUserAgent("WhatsApp/2.23.20.0")).toBe(true);
    expect(isBotUserAgent("facebookexternalhit/1.1")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBotUserAgent("")).toBe(true);
  });
  it("deja pasar navegadores reales", () => {
    expect(
      isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1"),
    ).toBe(false);
    expect(
      isBotUserAgent("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130.0 Mobile Safari/537.36"),
    ).toBe(false);
  });
});
