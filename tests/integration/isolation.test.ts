import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError } from "@/server/errors";
import { createAward, getAward, listAwardsByEvent } from "@/server/awards";
import { getEvent, listEvents, updateEvent } from "@/server/events";
import { opensForAward, opensForEvent } from "@/server/opens";
import { assignSticker, createStickerBatch, getSticker, listStickers } from "@/server/stickers";
import { listMedia, requestMediaUpload } from "@/server/media";
import { setStorage } from "@/lib/storage";
import {
  createEventFor,
  createOrganizationWithScope,
  MemoryStorage,
  resetDatabase,
} from "../helpers";

/**
 * Cada organización solo ve y modifica lo suyo. Se crean dos organizaciones y
 * se intenta cruzar datos desde todos los servicios.
 */
describe("aislamiento entre organizaciones", () => {
  beforeEach(async () => {
    await resetDatabase();
    setStorage(new MemoryStorage());
  });

  it("eventos: no se listan, leen ni editan desde otra organización", async () => {
    const a = await createOrganizationWithScope("A");
    const b = await createOrganizationWithScope("B");
    const eventA = await createEventFor(a.scope);

    expect(await listEvents(b.scope)).toHaveLength(0);
    await expect(getEvent(b.scope, eventA.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      updateEvent(b.scope, eventA.id, { name: "Hackeado", date: new Date(), sponsors: [] }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect((await getEvent(a.scope, eventA.id)).name).toBe("Premios de prueba");
  });

  it("premios: no se crean en eventos ajenos ni se leen", async () => {
    const a = await createOrganizationWithScope("A");
    const b = await createOrganizationWithScope("B");
    const eventA = await createEventFor(a.scope);
    const awardA = await createAward(a.scope, {
      eventId: eventA.id,
      title: "Premio A",
      recipientName: "Persona A",
      visibility: "PUBLIC",
    });

    await expect(
      createAward(b.scope, {
        eventId: eventA.id,
        title: "Intruso",
        recipientName: "X",
        visibility: "PUBLIC",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(getAward(b.scope, awardA.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(listAwardsByEvent(b.scope, eventA.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(listMedia(b.scope, awardA.id)).resolves.toHaveLength(0);
    await expect(
      requestMediaUpload(b.scope, {
        awardId: awardA.id,
        type: "PHOTO",
        mimeType: "image/jpeg",
        fileName: "x.jpg",
        sizeBytes: 100,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(opensForAward(b.scope, awardA.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(opensForEvent(b.scope, eventA.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("pegatinas: no se asignan a premios ajenos ni se ven", async () => {
    const a = await createOrganizationWithScope("A");
    const b = await createOrganizationWithScope("B");
    const eventA = await createEventFor(a.scope);
    const awardA = await createAward(a.scope, {
      eventId: eventA.id,
      title: "Premio A",
      recipientName: "Persona A",
      visibility: "PUBLIC",
    });
    const batchB = await createStickerBatch(b.scope, { count: 2 });
    const stickerB = batchB.stickers[0]!;

    // B intenta asignar su pegatina a un premio de A
    await expect(assignSticker(b.scope, stickerB.id, awardA.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    // A intenta manipular una pegatina de B
    await expect(assignSticker(a.scope, stickerB.id, awardA.id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(getSticker(a.scope, stickerB.id)).rejects.toBeInstanceOf(NotFoundError);
    expect(await listStickers(a.scope)).toHaveLength(0);
    expect(await listStickers(b.scope)).toHaveLength(2);
  });
});
