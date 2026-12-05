import { z } from "zod";
import { emptyToUndefined, hexColorSchema, idSchema, slugSchema } from "./common";

export const organizationInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  accentColor: hexColorSchema.default("#B08D57"),
  logoKey: emptyToUndefined(z.string().trim().max(300).optional()),
});

export const organizationBrandingSchema = organizationInputSchema.pick({
  name: true,
  accentColor: true,
  logoKey: true,
});

export const userInputSchema = z.object({
  email: z.email().trim().toLowerCase(),
  name: z.string().trim().min(2).max(120),
  password: z.string().min(10).max(200),
  role: z.enum(["PLATFORM_ADMIN", "ORG_MEMBER"]),
  organizationId: idSchema.optional(),
});

export type OrganizationInput = z.infer<typeof organizationInputSchema>;
export type UserInput = z.infer<typeof userInputSchema>;
