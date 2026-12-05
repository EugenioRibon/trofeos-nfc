import { z } from "zod";
import { emptyToUndefined, idSchema } from "./common";

export const sponsorInputSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1).max(120),
  logoKey: z.string().trim().max(300).optional(),
  order: z.number().int().min(0).default(0),
});

export const eventInputSchema = z.object({
  name: z.string().trim().min(2).max(160),
  edition: emptyToUndefined(z.string().trim().max(40).optional()),
  date: z.coerce.date(),
  venue: emptyToUndefined(z.string().trim().max(200).optional()),
  sponsors: z.array(sponsorInputSchema).max(30).default([]),
});

export type EventInput = z.infer<typeof eventInputSchema>;
export type SponsorInput = z.infer<typeof sponsorInputSchema>;
