import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createAward } from "@/server/awards";
import { NotFoundError } from "@/server/errors";
import { getMediaStatus, getOwnedMediaVariant } from "@/server/media";
import { getAwardPreview } from "@/server/public";
import { createEventFor, createOrganizationWithScope, resetDatabase } from "../helpers";

describe("medios privados del panel", () => {
  beforeEach(resetDatabase);

  it("solo la organización propietaria ve la variante, el estado y la vista previa", async () => {
    const a = await createOrganizationWithScope("A");
    const b = await createOrganizationWithScope("B");
    const event = await createEventFor(a.scope);
    const award = await createAward(a.scope, {
      eventId: event.id,
      title: "P",
      recipientName: "R",
      visibility: "PUBLIC",
    });
    const media = await db.media.create({
      data: {
        organizationId: a.organizationId,
        awardId: award.id,
        type: "PHOTO",
        originalKey: "x",
        processingStatus: "READY",
        variants: {
          w480: { key: "k/w480-aaaaaa.webp", contentType: "image/webp", width: 480, height: 320 },
        },
      },
    });

    expect(await getOwnedMediaVariant(a.scope, media.id, "w480")).toEqual({
      key: "k/w480-aaaaaa.webp",
      contentType: "image/webp",
    });
    expect(await getOwnedMediaVariant(a.scope, media.id, "w960")).toBeNull();
    await expect(getOwnedMediaVariant(b.scope, media.id, "w480")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(getMediaStatus(b.scope, media.id)).rejects.toBeInstanceOf(NotFoundError);

    // La vista previa muestra el borrador al dueño aunque no esté publicado
    const preview = await getAwardPreview(a.scope, award.id);
    expect(preview.photos.map((p) => p.id)).toEqual([media.id]);
    await expect(getAwardPreview(b.scope, award.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});
