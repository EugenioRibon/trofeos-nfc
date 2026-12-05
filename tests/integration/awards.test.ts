import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { RuleError } from "@/server/errors";
import {
  createAward,
  createAwardsBatch,
  publishAward,
  setAwardConsent,
  softDeleteAward,
  unpublishAward,
  getAward,
} from "@/server/awards";
import { getPublicAwardBySlug } from "@/server/public";
import { assignSticker, createStickerBatch, resolveStickerByCode } from "@/server/stickers";
import { createEventFor, createOrganizationWithScope, resetDatabase } from "../helpers";
import { NotFoundError } from "@/server/errors";

describe("premios: publicación, consentimiento y borrado", () => {
  beforeEach(resetDatabase);

  it("no se publica sin consentimiento; con él sí, y despublicar retira la página", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "Premio Joven Jurista",
      recipientName: "Ana Pérez",
      visibility: "PUBLIC",
    });

    await expect(publishAward(scope, award.id)).rejects.toBeInstanceOf(RuleError);
    expect(await getPublicAwardBySlug(award.slug)).toBeNull();

    await setAwardConsent(scope, award.id, true);
    const published = await publishAward(scope, award.id);
    expect(published.status).toBe("PUBLISHED");
    expect(published.publishedAt).toBeInstanceOf(Date);
    expect((await getPublicAwardBySlug(award.slug))?.id).toBe(award.id);

    await unpublishAward(scope, award.id);
    expect(await getPublicAwardBySlug(award.slug)).toBeNull();
  });

  it("genera slugs únicos para premiados repetidos", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const fields = { title: "Premio", recipientName: "Ana Pérez", visibility: "PUBLIC" as const };
    const first = await createAward(scope, { eventId: event.id, ...fields });
    const second = await createAward(scope, { eventId: event.id, ...fields });
    expect(first.slug).toBe("premio-ana-perez");
    expect(second.slug).toMatch(/^premio-ana-perez-[a-z0-9]{4}$/);
  });

  it("alta en lote respeta el orden", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const rows = ["Uno", "Dos", "Tres"].map((n) => ({
      title: `Premio ${n}`,
      recipientName: `Persona ${n}`,
      visibility: "PUBLIC" as const,
    }));
    const created = await createAwardsBatch(scope, event.id, rows);
    expect(created.map((a) => a.order)).toEqual([0, 1, 2]);
  });

  it("el borrado lógico oculta el premio y libera sus pegatinas", async () => {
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
    expect((await resolveStickerByCode(sticker.code)).kind).toBe("redirect");

    await softDeleteAward(scope, award.id);
    await expect(getAward(scope, award.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(await getPublicAwardBySlug(award.slug)).toBeNull();
    const freed = await db.sticker.findUniqueOrThrow({ where: { id: sticker.id } });
    expect(freed.status).toBe("FREE");
    expect(freed.awardId).toBeNull();
    // El registro sigue existiendo (borrado lógico)
    const raw = await db.award.findUniqueOrThrow({ where: { id: award.id } });
    expect(raw.deletedAt).toBeInstanceOf(Date);
  });
});
