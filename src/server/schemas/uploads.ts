import { z } from "zod";

export const LOGO_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export const logoUploadRequestSchema = z.object({
  mimeType: z.string().refine((m) => LOGO_MIME_TYPES.includes(m), "Formato no admitido"),
  sizeBytes: z.number().int().positive().max(MAX_LOGO_BYTES, "Archivo demasiado grande"),
});
