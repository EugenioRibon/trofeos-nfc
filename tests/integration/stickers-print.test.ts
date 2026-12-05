import { beforeEach, describe, expect, it } from "vitest";
import { createAward, publishAward, setAwardConsent } from "@/server/awards";
import { NotFoundError } from "@/server/errors";
import { recentOpensForEvent, recordOpen } from "@/server/opens";
import {
  assignSticker,
  createStickerBatch,
  getBatchForPrint,
  listAssignableAwards,
} from "@/server/stickers";
import { createEventFor, createOrganizationWithScope, resetDatabase } from "../helpers";

describe("hoja de pegatinas y actividad reciente", () => {
  beforeEach(resetDatabase);

  it("el lote incluye el premio y el evento de cada pegatina, solo para su organización", async () => {
    const a = await createOrganizationWithScope("A");
    const b = await createOrganizationWithScope("B");
    const event = await createEventFor(a.scope);
    const award = await createAward(a.scope, {
      eventId: event.id,
      title: "Premio",
      recipientName: "Ana",
      visibility: "PUBLIC",
    });
    const batch = await createStickerBatch(a.scope, { count: 2, label: "Gala" });
    await assignSticker(a.scope, batch.stickers[0]!.id, award.id);

    const printable = await getBatchForPrint(a.scope, batch.id);
    expect(printable.label).toBe("Gala");
    const assigned = printable.stickers.find((s) => s.award);
    expect(assigned?.award?.event.name).toBe("Premios de prueba");
    await expect(getBatchForPrint(b.scope, batch.id)).rejects.toBeInstanceOf(NotFoundError);

    const assignable = await listAssignableAwards(a.scope);
    expect(assignable).toHaveLength(1);
    expect(assignable[0]?.awards.map((x) => x.id)).toEqual([award.id]);
    expect(await listAssignableAwards(b.scope)).toHaveLength(0);
  });

  it("las aperturas recientes del evento llevan premio y código", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "Premio",
      recipientName: "Ana",
      visibility: "PUBLIC",
    });
    await setAwardConsent(scope, award.id, true);
    await publishAward(scope, award.id);
    const batch = await createStickerBatch(scope, { count: 1 });
    const sticker = batch.stickers[0]!;
    await assignSticker(scope, sticker.id, award.id);
    await recordOpen({
      stickerId: sticker.id,
      awardId: award.id,
      source: "QR",
      deviceType: "MOBILE",
      deviceOs: "ANDROID",
    });

    const recent = await recentOpensForEvent(scope, event.id);
    expect(recent).toHaveLength(1);
    expect(recent[0]?.award?.title).toBe("Premio");
    expect(recent[0]?.sticker.code).toBe(sticker.code);
  });
});
