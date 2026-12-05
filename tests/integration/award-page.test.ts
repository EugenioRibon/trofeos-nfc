import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createAward, publishAward, setAwardConsent } from "@/server/awards";
import { generateMetadata } from "@/app/(public)/p/[slug]/page";
import { createEventFor, createOrganizationWithScope, resetDatabase } from "../helpers";

describe("metadatos de la página del premio", () => {
  beforeEach(resetDatabase);

  it("publicado: título, descripción, Open Graph con póster y canónica", async () => {
    const { organizationId, scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "Premio Joven Jurista",
      recipientName: "Ana Pérez",
      citation: "Por una investigación que ya se cita en los juzgados.",
      visibility: "PUBLIC",
    });
    await setAwardConsent(scope, award.id, true);
    await publishAward(scope, award.id);
    await db.media.create({
      data: {
        organizationId,
        awardId: award.id,
        type: "VIDEO",
        originalKey: "x",
        processingStatus: "READY",
        variants: {
          mobile: {
            key: "k/mobile-aaaaaa.mp4",
            contentType: "video/mp4",
            width: 1280,
            height: 720,
          },
          "poster-jpg": {
            key: "k/poster-bbbbbb.jpg",
            contentType: "image/jpeg",
            width: 1280,
            height: 720,
          },
        },
      },
    });

    const meta = await generateMetadata({ params: Promise.resolve({ slug: award.slug }) });
    expect(meta.title).toBe("Ana Pérez · Premio Joven Jurista");
    expect(meta.description).toContain("investigación");
    expect(meta.robots).toBeUndefined();
    expect(meta.alternates?.canonical).toBe(`/p/${award.slug}`);
    const og = meta.openGraph as { images?: Array<{ url: string }> };
    expect(og.images?.[0]?.url).toMatch(/^\/m\/media\/.+\/poster-jpg\?v=bbbbbb$/);
  });

  it("solo con enlace: sin indexar", async () => {
    const { scope } = await createOrganizationWithScope();
    const event = await createEventFor(scope);
    const award = await createAward(scope, {
      eventId: event.id,
      title: "P",
      recipientName: "R",
      visibility: "UNLISTED",
    });
    await setAwardConsent(scope, award.id, true);
    await publishAward(scope, award.id);
    const meta = await generateMetadata({ params: Promise.resolve({ slug: award.slug }) });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it("no publicado: título genérico y sin indexar", async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "no-existe" }) });
    expect(meta.title).toBe("Premio no disponible");
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});
