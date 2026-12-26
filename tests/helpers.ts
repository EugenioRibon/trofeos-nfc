import { db } from "@/lib/db";
import { createEvent } from "@/server/events";
import { scopeForOrganization, type Scope } from "@/server/scope";
import type { Storage, StoredObject, ObjectInfo, UploadTarget } from "@/lib/storage";
import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";

/** Vacía todas las tablas de dominio y de autenticación. */
export async function resetDatabase(): Promise<void> {
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "Open", "Sticker", "StickerBatch", "Media", "Award", "Sponsor", "Event", "Job", "session", "account", "verification", "user", "Organization" CASCADE',
  );
}

let counter = 0;

export async function createOrganizationWithScope(
  name = "Org",
): Promise<{ organizationId: string; scope: Scope }> {
  counter += 1;
  const org = await db.organization.create({
    data: { name: `${name} ${counter}`, slug: `org-${counter}-${Date.now()}` },
  });
  return { organizationId: org.id, scope: scopeForOrganization(org.id, `user-${counter}`) };
}

export async function createEventFor(scope: Scope) {
  return createEvent(scope, {
    name: "Premios de prueba",
    edition: "I",
    date: new Date("2026-06-01T19:00:00Z"),
    venue: "Madrid",
    sponsors: [],
  });
}

/** Almacenamiento en memoria para pruebas que no necesitan RustFS. */
export class MemoryStorage implements Storage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  readonly corsOrigins: string[] = [];

  async ensureBucket(): Promise<void> {}
  async ensureCors(origins: string[]): Promise<void> {
    this.corsOrigins.push(...origins);
  }
  async createUploadUrl(key: string, opts: { contentType: string }): Promise<UploadTarget> {
    return {
      url: `memory://upload/${encodeURIComponent(key)}`,
      method: "PUT",
      headers: { "Content-Type": opts.contentType },
      expiresAt: new Date(Date.now() + 60_000),
    };
  }
  async createDownloadUrl(key: string): Promise<string> {
    return `memory://download/${encodeURIComponent(key)}`;
  }
  async putObject(
    key: string,
    body: Buffer | Readable,
    opts: { contentType: string },
  ): Promise<void> {
    const buf = Buffer.isBuffer(body) ? body : Buffer.concat(await body.toArray());
    this.objects.set(key, { body: buf, contentType: opts.contentType });
  }
  async getObject(key: string, opts?: { range?: string }): Promise<StoredObject | null> {
    const obj = this.objects.get(key);
    if (!obj) return null;
    const m = opts?.range ? /^bytes=(\d+)-(\d*)$/.exec(opts.range) : null;
    if (m) {
      const start = Number(m[1]);
      const end = m[2] ? Math.min(Number(m[2]), obj.body.length - 1) : obj.body.length - 1;
      const slice = obj.body.subarray(start, end + 1);
      return {
        body: Readable.from(slice),
        contentType: obj.contentType,
        contentLength: slice.length,
        contentRange: `bytes ${start}-${end}/${obj.body.length}`,
        etag: undefined,
        lastModified: undefined,
      };
    }
    return {
      body: Readable.from(obj.body),
      contentType: obj.contentType,
      contentLength: obj.body.length,
      contentRange: undefined,
      etag: undefined,
      lastModified: undefined,
    };
  }
  async headObject(key: string): Promise<ObjectInfo | null> {
    const obj = this.objects.get(key);
    if (!obj) return null;
    return {
      contentType: obj.contentType,
      contentLength: obj.body.length,
      etag: undefined,
      lastModified: undefined,
    };
  }
  async deleteObjects(keys: string[]): Promise<void> {
    for (const k of keys) this.objects.delete(k);
  }
  async downloadToFile(): Promise<void> {
    throw new Error("No implementado en MemoryStorage");
  }
  async uploadFile(): Promise<void> {
    throw new Error("No implementado en MemoryStorage");
  }
}

/** Credencial de prueba generada al vuelo: nada literal en el repositorio. */
export function testSecret(prefix = "prueba"): string {
  return `${prefix}-${randomBytes(9).toString("base64url")}`;
}
