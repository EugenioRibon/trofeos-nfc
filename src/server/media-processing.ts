import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { db } from "@/lib/db";
import { processPhoto, posterToWebp } from "@/lib/images";
import { PHOTO_VARIANTS, VIDEO_VARIANTS, type MediaVariants } from "@/lib/media/variants";
import { getStorage } from "@/lib/storage";
import { mediaVariantKey } from "@/lib/storage/keys";
import { getVideoPipeline } from "@/lib/video";
import { markMediaFailed, markMediaProcessed } from "./media";

/**
 * Procesa un medio: descarga el original, genera las versiones (vídeo móvil y
 * póster, o tamaños de foto), las sube y actualiza el registro.
 * Lo ejecuta el worker; no recibe alcance porque actúa como sistema.
 */
export async function processMedia(mediaId: string): Promise<void> {
  const media = await db.media.findFirst({ where: { id: mediaId, deletedAt: null } });
  if (!media) return; // borrado mientras esperaba en la cola
  await db.media.update({ where: { id: mediaId }, data: { processingStatus: "PROCESSING" } });

  const storage = getStorage();
  const workDir = await mkdtemp(path.join(os.tmpdir(), "trofeos-media-"));
  try {
    const ext = path.extname(media.originalKey) || ".bin";
    const inputPath = path.join(workDir, `original${ext}`);
    await storage.downloadToFile(media.originalKey, inputPath);
    const keyBase = { organizationId: media.organizationId, awardId: media.awardId, mediaId };
    const variants: MediaVariants = {};

    if (media.type === "VIDEO") {
      const result = await getVideoPipeline().process({ inputPath, workDir });
      const mobileKey = mediaVariantKey({
        ...keyBase,
        variant: VIDEO_VARIANTS.mobile,
        extension: "mp4",
      });
      const posterKey = mediaVariantKey({
        ...keyBase,
        variant: VIDEO_VARIANTS.poster,
        extension: "jpg",
      });
      const posterWebpPath = path.join(workDir, "poster.webp");
      const posterWebp = await posterToWebp(result.posterPath, posterWebpPath);
      const posterWebpKey = mediaVariantKey({ ...keyBase, variant: "poster", extension: "webp" });
      await Promise.all([
        storage.uploadFile(mobileKey, result.mobilePath, "video/mp4"),
        storage.uploadFile(posterKey, result.posterPath, "image/jpeg"),
        storage.uploadFile(posterWebpKey, posterWebpPath, "image/webp"),
      ]);
      variants[VIDEO_VARIANTS.mobile] = {
        key: mobileKey,
        contentType: "video/mp4",
        width: result.mobileWidth,
        height: result.mobileHeight,
      };
      variants[VIDEO_VARIANTS.poster] = {
        key: posterWebpKey,
        contentType: "image/webp",
        width: posterWebp.width,
        height: posterWebp.height,
      };
      variants["poster-jpg"] = {
        key: posterKey,
        contentType: "image/jpeg",
        width: result.posterWidth,
        height: result.posterHeight,
      };
      await markMediaProcessed(mediaId, {
        variants,
        posterKey,
        durationSec: result.probe.durationSec,
        width: result.probe.width,
        height: result.probe.height,
      });
      return;
    }

    const result = await processPhoto(inputPath, workDir);
    await Promise.all(
      result.variants.map(async (v) => {
        const key = mediaVariantKey({ ...keyBase, variant: v.name, extension: "webp" });
        await storage.uploadFile(key, v.path, v.contentType);
        variants[v.name] = { key, contentType: v.contentType, width: v.width, height: v.height };
      }),
    );
    const poster = variants[PHOTO_VARIANTS.w960] ?? variants[PHOTO_VARIANTS.w480];
    await markMediaProcessed(mediaId, {
      variants,
      posterKey: poster?.key ?? null,
      durationSec: null,
      width: result.width,
      height: result.height,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await markMediaFailed(mediaId, message);
    throw err;
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
