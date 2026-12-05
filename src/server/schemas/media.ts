import { z } from "zod";
import { idSchema } from "./common";

export const VIDEO_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"];
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GB
export const MAX_PHOTO_BYTES = 30 * 1024 * 1024; // 30 MB

export const mediaUploadRequestSchema = z
  .object({
    awardId: idSchema,
    type: z.enum(["VIDEO", "PHOTO"]),
    mimeType: z.string().trim().min(3).max(100),
    fileName: z.string().trim().min(1).max(255),
    sizeBytes: z.number().int().positive(),
  })
  .superRefine((v, ctx) => {
    const allowed = v.type === "VIDEO" ? VIDEO_MIME_TYPES : PHOTO_MIME_TYPES;
    if (!allowed.includes(v.mimeType)) {
      ctx.addIssue({ code: "custom", path: ["mimeType"], message: "Formato no admitido" });
    }
    const max = v.type === "VIDEO" ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;
    if (v.sizeBytes > max) {
      ctx.addIssue({ code: "custom", path: ["sizeBytes"], message: "Archivo demasiado grande" });
    }
  });

export const reorderMediaSchema = z.object({
  awardId: idSchema,
  mediaIds: z.array(idSchema).min(1).max(200),
});

export type MediaUploadRequest = z.infer<typeof mediaUploadRequestSchema>;
