import { beforeEach, describe, expect, it } from "vitest";
import { createAward, publishAward, setAwardConsent } from "@/server/awards";
import { RuleError } from "@/server/errors";
import {
  assignSticker,
  createStickerBatch,
  disableSticker,
  enableSticker,
  resolveStickerByCode,
  unassignSticker,
} from "@/server/stickers";
import { createEventFor, createOrganizationWithScope, resetDatabase } from "../helpers";

async function publishedAward(scope: Parameters<typeof createAward>[0], title: string) {
  const event = await createEventFor(scope);
  const award = await createAward(scope, {
    eventId: event.id,
    title,
    recipientName: "X",
    visibility: "PUBLIC",
  });
  await setAwardConsent(scope, award.id, true);
  return publishAward(scope, award.id);
}

describe("pegatinas", () => {
  beforeEach(resetDatabase);

  it("un lote crea códigos únicos y libres", async () => {
    const { scope } = await createOrganizationWithScope();
    const batch = await createStickerBatch(scope, { count: 25, label: "Gala" });
    expect(batch.stickers).toHaveLength(25);
    expect(new Set(batch.stickers.map((s) => s.code)).size).toBe(25);
    expect(batch.stickers.every((s) => s.status === "FREE")).toBe(true);
  });

  it("resuelve cada estado de /t/[codigo]", async () => {
    const { scope } = await createOrganizationWithScope();
    const award = await publishedAward(scope, "Premio");
    const batch = await createStickerBatch(scope, { count: 3 });
    const [free, assigned, disabled] = batch.stickers as [
      (typeof batch.stickers)[number],
      (typeof batch.stickers)[number],
      (typeof batch.stickers)[number],
    ];

    expect(await resolveStickerByCode("abc")).toMatchObject({
      kind: "unavailable",
      reason: "invalid",
    });
    expect(await resolveStickerByCode("ZZZZZZZZZZ")).toMatchObject({
      kind: "unavailable",
      reason: "unknown",
    });
    expect(await resolveStickerByCode(free.code)).toMatchObject({
      kind: "unavailable",
      reason: "free",
    });

    await assignSticker(scope, assigned.id, award.id);
    expect(await resolveStickerByCode(assigned.code)).toMatchObject({
      kind: "redirect",
      slug: award.slug,
    });
    // Se admite el código escrito en minúsculas y con guion
    const human = `${assigned.code.slice(0, 5)}-${assigned.code.slice(5).toLowerCase()}`;
    expect((await resolveStickerByCode(human)).kind).toBe("redirect");

    await disableSticker(scope, disabled.id);
    expect(await resolveStickerByCode(disabled.code)).toMatchObject({
      kind: "unavailable",
      reason: "disabled",
    });
    await expect(assignSticker(scope, disabled.id, award.id)).rejects.toBeInstanceOf(RuleError);
    await enableSticker(scope, disabled.id);
    expect((await resolveStickerByCode(disabled.code)).kind).toBe("unavailable");
  });

  it("reasigna sin cambiar el código y refleja la despublicación", async () => {
    const { scope } = await createOrganizationWithScope();
    const first = await publishedAward(scope, "Primero");
    const second = await publishedAward(scope, "Segundo");
    const batch = await createStickerBatch(scope, { count: 1 });
    const sticker = batch.stickers[0]!;

    await assignSticker(scope, sticker.id, first.id);
    expect(await resolveStickerByCode(sticker.code)).toMatchObject({
      kind: "redirect",
      slug: first.slug,
    });

    const reassigned = await assignSticker(scope, sticker.id, second.id);
    expect(reassigned.code).toBe(sticker.code);
    expect(await resolveStickerByCode(sticker.code)).toMatchObject({
      kind: "redirect",
      slug: second.slug,
    });

    await unassignSticker(scope, sticker.id);
    expect(await resolveStickerByCode(sticker.code)).toMatchObject({
      kind: "unavailable",
      reason: "free",
    });
  });
});
