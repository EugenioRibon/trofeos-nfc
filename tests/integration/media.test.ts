import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { setStorage } from "@/lib/storage";
import { createAward } from "@/server/awards";
import { RuleError } from "@/server/errors";
import {
  completeMediaUpload,
  requestMediaUpload,
  softDeleteMedia,
  listMedia,
} from "@/server/media";
import { getPublicAwardBySlug } from "@/server/public";
import {
  createEventFor,
  createOrganizationWithScope,
  MemoryStorage,
  resetDatabase,
} from "../helpers";

describe("medios: subida en dos pasos", () => {
  let storage: MemoryStorage;

  beforeEach(async () => {
    await resetDatabase();
    storage = new MemoryStorage();
    setStorage(storage);
  });

  it("registra, confirma y encola el procesado", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "P",
      recipientName: "R",
      visibility: "PUBLIC",
    });

    const { media, upload } = await requestMediaUpload(scope, {
      awardId: award.id,
      type: "VIDEO",
      mimeType: "video/mp4",
      fileName: "discurso.mp4",
      sizeBytes: 1000,
    });
    expect(media.processingStatus).toBe("UPLOADING");
    expect(media.originalKey).toMatch(
      new RegExp(`^org/.+/awards/${award.id}/media/${media.id}/original\\.mp4$`),
    );
    expect(upload.method).toBe("PUT");
    expect(upload.headers["Content-Type"]).toBe("video/mp4");

    // Sin archivo en el almacenamiento no se confirma
    await expect(completeMediaUpload(scope, media.id)).rejects.toBeInstanceOf(RuleError);

    await storage.putObject(media.originalKey, Buffer.from("video"), { contentType: "video/mp4" });
    const confirmed = await completeMediaUpload(scope, media.id);
    expect(confirmed.processingStatus).toBe("QUEUED");
    const jobs = await db.job.findMany();
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.payload).toEqual({ mediaId: media.id });
  });

  it("solo admite un vídeo por premio y valida formato y tamaño", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "P",
      recipientName: "R",
      visibility: "PUBLIC",
    });
    await requestMediaUpload(scope, {
      awardId: award.id,
      type: "VIDEO",
      mimeType: "video/mp4",
      fileName: "a.mp4",
      sizeBytes: 10,
    });
    await expect(
      requestMediaUpload(scope, {
        awardId: award.id,
        type: "VIDEO",
        mimeType: "video/mp4",
        fileName: "b.mp4",
        sizeBytes: 10,
      }),
    ).rejects.toBeInstanceOf(RuleError);
    await expect(
      requestMediaUpload(scope, {
        awardId: award.id,
        type: "PHOTO",
        mimeType: "application/pdf",
        fileName: "x.pdf",
        sizeBytes: 10,
      }),
    ).rejects.toBeInstanceOf(RuleError);
  });

  it("los medios borrados o no listos no salen en la página pública", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "P",
      recipientName: "R",
      visibility: "PUBLIC",
    });
    await db.award.update({
      where: { id: award.id },
      data: { status: "PUBLISHED", consentGiven: true },
    });
    const { media: photo } = await requestMediaUpload(scope, {
      awardId: award.id,
      type: "PHOTO",
      mimeType: "image/jpeg",
      fileName: "f.jpg",
      sizeBytes: 10,
    });
    const { media: ready } = await requestMediaUpload(scope, {
      awardId: award.id,
      type: "PHOTO",
      mimeType: "image/jpeg",
      fileName: "g.jpg",
      sizeBytes: 10,
    });
    await db.media.update({ where: { id: ready.id }, data: { processingStatus: "READY" } });

    let pub = await getPublicAwardBySlug(award.slug);
    expect(pub?.photos.map((p) => p.id)).toEqual([ready.id]);

    await softDeleteMedia(scope, ready.id);
    pub = await getPublicAwardBySlug(award.slug);
    expect(pub?.photos).toHaveLength(0);
    expect((await listMedia(scope, award.id)).map((m) => m.id)).toEqual([photo.id]);
  });
});
