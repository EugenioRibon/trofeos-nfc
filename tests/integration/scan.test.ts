import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { MemoryRateLimiter } from "@/lib/rate-limit";
import { createAward, publishAward, setAwardConsent } from "@/server/awards";
import { recordOpen, opensForAward } from "@/server/opens";
import { clientIp, handleScan, UNAVAILABLE_PATH } from "@/server/scan";
import { assignSticker, createStickerBatch, disableSticker } from "@/server/stickers";
import { createEventFor, createOrganizationWithScope, resetDatabase } from "../helpers";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const WHATSAPP = "WhatsApp/2.23.20.0";

function limiter(limit = 100) {
  return new MemoryRateLimiter(limit, 60_000);
}

async function fixture() {
  const { scope } = await createOrganizationWithScope();
  const event = await createEventFor(scope);
  const award = await createAward(scope, {
    eventId: event.id,
    title: "P",
    recipientName: "R",
    visibility: "PUBLIC",
  });
  await setAwardConsent(scope, award.id, true);
  await publishAward(scope, award.id);
  const batch = await createStickerBatch(scope, { count: 3 });
  const [assigned, free, disabled] = batch.stickers as [
    (typeof batch.stickers)[number],
    (typeof batch.stickers)[number],
    (typeof batch.stickers)[number],
  ];
  await assignSticker(scope, assigned.id, award.id);
  await disableSticker(scope, disabled.id);
  return { scope, award, assigned, free, disabled };
}

describe("flujo de escaneo /t", () => {
  beforeEach(resetDatabase);

  it("redirige al premio y prepara la apertura con origen y dispositivo", async () => {
    const { award, assigned } = await fixture();
    const nfc = await handleScan(
      { code: assigned.code, origin: null, userAgent: IPHONE, ip: "1.1.1.1" },
      limiter(),
    );
    expect(nfc).toMatchObject({
      kind: "redirect",
      location: `/p/${award.slug}`,
      open: {
        stickerId: assigned.id,
        awardId: award.id,
        source: "NFC",
        deviceType: "MOBILE",
        deviceOs: "IOS",
      },
    });
    const qr = await handleScan(
      { code: assigned.code, origin: "qr", userAgent: IPHONE, ip: "1.1.1.1" },
      limiter(),
    );
    expect(qr.kind === "redirect" && qr.open?.source).toBe("QR");
  });

  it("las vistas previas de mensajería se redirigen pero no cuentan", async () => {
    const { assigned } = await fixture();
    const out = await handleScan(
      { code: assigned.code, origin: null, userAgent: WHATSAPP, ip: "1.1.1.1" },
      limiter(),
    );
    expect(out.kind).toBe("redirect");
    expect(out.kind === "redirect" && out.open).toBeNull();
  });

  it("pegatina libre, desactivada o código inválido: no disponible", async () => {
    const { free, disabled } = await fixture();
    for (const code of [free.code, disabled.code, "XXXXXXXXXX", "mal"]) {
      const out = await handleScan(
        { code, origin: null, userAgent: IPHONE, ip: "1.1.1.1" },
        limiter(),
      );
      expect(out.kind).toBe("unavailable");
    }
    expect(UNAVAILABLE_PATH).toBe("/no-disponible");
  });

  it("limita por IP sin afectar a otras", async () => {
    const { assigned } = await fixture();
    const l = limiter(2);
    const req = { code: assigned.code, origin: null, userAgent: IPHONE, ip: "9.9.9.9" };
    expect((await handleScan(req, l)).kind).toBe("redirect");
    expect((await handleScan(req, l)).kind).toBe("redirect");
    expect((await handleScan(req, l)).kind).toBe("rate_limited");
    expect((await handleScan({ ...req, ip: "8.8.8.8" }, l)).kind).toBe("redirect");
  });

  it("la apertura registrada aparece en la actividad del premio", async () => {
    const { scope, award, assigned } = await fixture();
    const out = await handleScan(
      { code: assigned.code, origin: "qr", userAgent: IPHONE, ip: "1.1.1.1" },
      limiter(),
    );
    if (out.kind !== "redirect" || !out.open) throw new Error("esperaba redirección con apertura");
    await recordOpen(out.open);
    const { stats, recent } = await opensForAward(scope, award.id);
    expect(stats.total).toBe(1);
    expect(stats.bySource.QR).toBe(1);
    expect(stats.byOs.IOS).toBe(1);
    expect(recent[0]?.sticker.code).toBe(assigned.code);
    // Sin datos personales
    const row = await db.open.findFirstOrThrow();
    expect(Object.keys(row)).not.toContain("ip");
    expect(Object.keys(row)).not.toContain("userAgent");
  });

  it("toma la IP del proxy cuando existe", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe(
      "203.0.113.5",
    );
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("local");
  });
});
