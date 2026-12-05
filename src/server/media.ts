import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getStorage } from "@/lib/storage";
import { extensionForMime, mediaOriginalKey } from "@/lib/storage/keys";
import { enqueueJob, JOB_TYPES } from "@/lib/queue";
import { parseVariants } from "@/lib/media/variants";
import { NotFoundError, RuleError } from "./errors";
import { requireOrganization, type Scope } from "./scope";
import type { MediaUploadRequest } from "./schemas/media";

async function findOwnedMedia(scope: Scope, mediaId: string) {
  const organizationId = requireOrganization(scope);
  const media = await db.media.findFirst({
    where: { id: mediaId, organizationId, deletedAt: null },
  });
  if (!media) throw new NotFoundError("Medio no encontrado.");
  return media;
}

/**
 * Paso 1 de la subida: registra el medio y devuelve la URL firmada a la que el
 * navegador sube el archivo directamente.
 */
export async function requestMediaUpload(scope: Scope, input: MediaUploadRequest) {
  const organizationId = requireOrganization(scope);
  const award = await db.award.findFirst({
    where: { id: input.awardId, organizationId, deletedAt: null },
    select: { id: true },
  });
  if (!award) throw new NotFoundError("Premio no encontrado.");
  const extension = extensionForMime(input.mimeType);
  if (!extension) throw new RuleError("Formato no admitido.", "UNSUPPORTED_MIME");

  if (input.type === "VIDEO") {
    const existing = await db.media.count({
      where: { awardId: award.id, type: "VIDEO", deletedAt: null },
    });
    if (existing > 0) throw new RuleError("El premio ya tiene un vídeo.", "VIDEO_EXISTS");
  }

  const order = await db.media.count({ where: { awardId: award.id, deletedAt: null } });
  const media = await db.$transaction(async (tx) => {
    const created = await tx.media.create({
      data: {
        organizationId,
        awardId: award.id,
        type: input.type,
        originalKey: "pending",
        originalName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        processingStatus: "UPLOADING",
        order,
      },
    });
    const originalKey = mediaOriginalKey({
      organizationId,
      awardId: award.id,
      mediaId: created.id,
      extension,
    });
    return tx.media.update({ where: { id: created.id }, data: { originalKey } });
  });

  const upload = await getStorage().createUploadUrl(media.originalKey, {
    contentType: input.mimeType,
  });
  return { media, upload };
}

/** Paso 2: el navegador confirma la subida; se comprueba y se encola el procesado. */
export async function completeMediaUpload(scope: Scope, mediaId: string) {
  const media = await findOwnedMedia(scope, mediaId);
  if (media.processingStatus !== "UPLOADING" && media.processingStatus !== "FAILED") {
    return media;
  }
  const info = await getStorage().headObject(media.originalKey);
  if (!info) throw new RuleError("El archivo no ha llegado al almacenamiento.", "UPLOAD_MISSING");
  return db.$transaction(async (tx) => {
    const updated = await tx.media.update({
      where: { id: media.id },
      data: {
        processingStatus: "QUEUED",
        processingError: null,
        sizeBytes: info.contentLength ?? media.sizeBytes,
      },
    });
    await enqueueJob(tx as unknown as typeof db, JOB_TYPES.PROCESS_MEDIA, { mediaId: media.id });
    return updated;
  });
}

export async function retryMediaProcessing(scope: Scope, mediaId: string) {
  const media = await findOwnedMedia(scope, mediaId);
  if (media.processingStatus !== "FAILED") return media;
  return db.$transaction(async (tx) => {
    const updated = await tx.media.update({
      where: { id: media.id },
      data: { processingStatus: "QUEUED", processingError: null },
    });
    await enqueueJob(tx as unknown as typeof db, JOB_TYPES.PROCESS_MEDIA, { mediaId: media.id });
    return updated;
  });
}

export async function listMedia(scope: Scope, awardId: string) {
  const organizationId = requireOrganization(scope);
  return db.media.findMany({
    where: { awardId, organizationId, deletedAt: null },
    orderBy: { order: "asc" },
  });
}

export async function reorderMedia(scope: Scope, awardId: string, mediaIds: string[]) {
  const organizationId = requireOrganization(scope);
  const owned = await db.media.findMany({
    where: { awardId, organizationId, deletedAt: null },
    select: { id: true },
  });
  const ownedIds = new Set(owned.map((m) => m.id));
  const ordered = mediaIds.filter((id) => ownedIds.has(id));
  await db.$transaction(
    ordered.map((id, index) => db.media.update({ where: { id }, data: { order: index } })),
  );
}

/** Borrado lógico. Los objetos del almacenamiento se limpian aparte. */
export async function softDeleteMedia(scope: Scope, mediaId: string) {
  const media = await findOwnedMedia(scope, mediaId);
  await db.media.update({ where: { id: media.id }, data: { deletedAt: new Date() } });
}

/** Variante de un medio propio, para la entrega privada del panel. */
export async function getOwnedMediaVariant(scope: Scope, mediaId: string, variant: string) {
  const media = await findOwnedMedia(scope, mediaId);
  const v = parseVariants(media.variants)[variant];
  return v ? { key: v.key, contentType: v.contentType } : null;
}

export async function getMediaStatus(scope: Scope, mediaId: string) {
  const media = await findOwnedMedia(scope, mediaId);
  return { id: media.id, status: media.processingStatus, error: media.processingError };
}

/** Solo para el worker: actualiza el resultado del procesado. */
export async function markMediaProcessed(
  mediaId: string,
  result: {
    variants: Prisma.InputJsonValue;
    posterKey: string | null;
    durationSec: number | null;
    width: number | null;
    height: number | null;
  },
) {
  return db.media.update({
    where: { id: mediaId },
    data: { ...result, processingStatus: "READY", processingError: null },
  });
}

export async function markMediaFailed(mediaId: string, error: string) {
  return db.media.update({
    where: { id: mediaId },
    data: { processingStatus: "FAILED", processingError: error.slice(0, 2000) },
  });
}
