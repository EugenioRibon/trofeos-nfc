import { z } from "zod";
import { emptyToUndefined, idSchema } from "./common";

export const awardFieldsSchema = z.object({
  title: z.string().trim().min(2).max(160),
  recipientName: z.string().trim().min(2).max(160),
  recipientTitle: emptyToUndefined(z.string().trim().max(200).optional()),
  category: emptyToUndefined(z.string().trim().max(120).optional()),
  citation: emptyToUndefined(z.string().trim().max(2000).optional()),
  visibility: z.enum(["PUBLIC", "UNLISTED"]).default("PUBLIC"),
  order: z.number().int().min(0).optional(),
});

export const awardInputSchema = awardFieldsSchema.extend({ eventId: idSchema });

export const awardBatchInputSchema = z.object({
  eventId: idSchema,
  rows: z.array(awardFieldsSchema).min(1).max(200),
});

export const consentInputSchema = z.object({
  consentGiven: z.boolean(),
});

export type AwardFields = z.infer<typeof awardFieldsSchema>;
export type AwardInput = z.infer<typeof awardInputSchema>;
export type AwardBatchInput = z.infer<typeof awardBatchInputSchema>;
