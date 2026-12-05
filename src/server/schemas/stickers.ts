import { z } from "zod";
import { emptyToUndefined, idSchema } from "./common";

export const stickerBatchInputSchema = z.object({
  count: z.number().int().min(1).max(500),
  label: emptyToUndefined(z.string().trim().max(80).optional()),
});

export const assignStickerSchema = z.object({
  stickerId: idSchema,
  awardId: idSchema,
});

export type StickerBatchInput = z.infer<typeof stickerBatchInputSchema>;
