import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { setStorage } from "@/lib/storage";
import { createAward, publishAward, setAwardConsent, unpublishAward } from "@/server/awards";
import { buildDeliveryResponse, resolveDeliveryPath } from "@/server/media-delivery";
import { GET } from "@/app/m/[...path]/route";
import {
  createEventFor,
  createOrganizationWithScope,
  MemoryStorage,
  resetDatabase,
} from "../helpers";

async function setup() {
  const storage = new MemoryStorage();
  setStorage(storage);
  const { organizationId, scope } = await createOrganizationWithScope();
  const event = await createEventFor(scope);
  const award = await createAward(scope, {
    eventId: event.id,
    title: "P",
    recipientName: "R",
    visibility: "PUBLIC",
  });
  await setAwardConsent(scope, award.id, true);
  await publishAward(scope, award.id);
  const key = `org/${organizationId}/awards/${award.id}/media/m/mobile-abc123.mp4`;
  await storage.putObject(key, Buffer.from("0123456789"), { contentType: "video/mp4" });
  const media = await db.media.create({
    data: {
      organizationId,
      awardId: award.id,
      type: "VIDEO",
      originalKey: "x",
      processingStatus: "READY",
      variants: { mobile: { key, contentType: "video/mp4", width: 1280, height: 720 } },
    },
  });
  return { scope, award, media, key, storage };
}

describe("entrega de medios /m", () => {
  beforeEach(resetDatabase);

  it("resuelve variantes de premios publicados y nada más", async () => {
    const { scope, award, media, key } = await setup();
    expect(await resolveDeliveryPath(["media", media.id, "mobile"])).toEqual({
      key,
      contentType: "video/mp4",
    });
    expect(await resolveDeliveryPath(["media", media.id, "poster"])).toBeNull();
    expect(await resolveDeliveryPath(["media", "otro", "mobile"])).toBeNull();
    expect(await resolveDeliveryPath(["nada"])).toBeNull();

    await unpublishAward(scope, award.id);
    expect(await resolveDeliveryPath(["media", media.id, "mobile"])).toBeNull();
  });

  it("sirve el objeto completo o parcial con cabeceras de caché y rangos", async () => {
    const { media } = await setup();
    const url = `http://localhost/m/media/${media.id}/mobile`;
    const params = Promise.resolve({ path: ["media", media.id, "mobile"] });

    const full = await GET(new Request(url), { params });
    expect(full.status).toBe(200);
    expect(full.headers.get("content-type")).toBe("video/mp4");
    expect(full.headers.get("accept-ranges")).toBe("bytes");
    expect(full.headers.get("cache-control")).toContain("max-age");
    expect(await full.text()).toBe("0123456789");

    const partial = await GET(new Request(url, { headers: { range: "bytes=2-4" } }), { params });
    expect(partial.status).toBe(206);
    expect(partial.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(await partial.text()).toBe("234");

    const missing = await GET(new Request("http://localhost/m/media/x/mobile"), {
      params: Promise.resolve({ path: ["media", "x", "mobile"] }),
    });
    expect(missing.status).toBe(404);
    expect(missing.headers.get("cache-control")).toBe("no-store");
  });

  it("HEAD no envía cuerpo", async () => {
    const { key } = await setup();
    const res = await buildDeliveryResponse(
      new Request("http://localhost/m/x", { method: "HEAD" }),
      {
        key,
        contentType: "video/mp4",
      },
    );
    expect(res.status).toBe(200);
    expect(res.body).toBeNull();
    expect(res.headers.get("content-length")).toBe("10");
  });
});
