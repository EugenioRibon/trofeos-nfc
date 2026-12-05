import { db } from "@/lib/db";
import { generateStickerCode, isValidStickerCode, normalizeStickerCode } from "@/lib/codes";
import type { StickerStatus } from "@/generated/prisma/enums";
import { NotFoundError, RuleError } from "./errors";
import { requireOrganization, type Scope } from "./scope";

const stickerInclude = {
  award: {
    select: {
      id: true,
      title: true,
      recipientName: true,
      slug: true,
      status: true,
      deletedAt: true,
    },
  },
  batch: { select: { id: true, label: true, createdAt: true } },
};

async function findOwnedSticker(scope: Scope, stickerId: string) {
  const organizationId = requireOrganization(scope);
  const sticker = await db.sticker.findFirst({
    where: { id: stickerId, organizationId },
    include: stickerInclude,
  });
  if (!sticker) throw new NotFoundError("Pegatina no encontrada.");
  return sticker;
}

export async function createStickerBatch(scope: Scope, input: { count: number; label?: string }) {
  const organizationId = requireOrganization(scope);
  const batch = await db.stickerBatch.create({
    data: { organizationId, label: input.label ?? null },
  });
  const created: string[] = [];
  // Colisiones casi imposibles (50 bits), pero se reintenta por si acaso.
  let remaining = input.count;
  while (remaining > 0) {
    const codes = Array.from({ length: remaining }, () => generateStickerCode());
    const result = await db.sticker.createMany({
      data: codes.map((code) => ({ code, organizationId, batchId: batch.id })),
      skipDuplicates: true,
    });
    created.push(...codes);
    remaining -= result.count;
  }
  return db.stickerBatch.findUniqueOrThrow({
    where: { id: batch.id },
    include: { stickers: { orderBy: { code: "asc" }, include: stickerInclude } },
  });
}

export async function listBatches(scope: Scope) {
  const organizationId = requireOrganization(scope);
  return db.stickerBatch.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { stickers: true } } },
  });
}

export async function listStickers(
  scope: Scope,
  filter: { status?: StickerStatus; batchId?: string; awardId?: string } = {},
) {
  const organizationId = requireOrganization(scope);
  return db.sticker.findMany({
    where: { organizationId, ...filter },
    orderBy: [{ createdAt: "desc" }, { code: "asc" }],
    include: stickerInclude,
  });
}

export async function getSticker(scope: Scope, stickerId: string) {
  return findOwnedSticker(scope, stickerId);
}

/** Asignar o reasignar: el premio debe ser de la misma organización. */
export async function assignSticker(scope: Scope, stickerId: string, awardId: string) {
  const organizationId = requireOrganization(scope);
  const sticker = await findOwnedSticker(scope, stickerId);
  if (sticker.status === "DISABLED")
    throw new RuleError("La pegatina está desactivada.", "DISABLED");
  const award = await db.award.findFirst({
    where: { id: awardId, organizationId, deletedAt: null },
    select: { id: true },
  });
  if (!award) throw new NotFoundError("Premio no encontrado.");
  return db.sticker.update({
    where: { id: sticker.id },
    data: { awardId: award.id, status: "ASSIGNED" },
    include: stickerInclude,
  });
}

export async function unassignSticker(scope: Scope, stickerId: string) {
  const sticker = await findOwnedSticker(scope, stickerId);
  if (sticker.status === "DISABLED")
    throw new RuleError("La pegatina está desactivada.", "DISABLED");
  return db.sticker.update({
    where: { id: sticker.id },
    data: { awardId: null, status: "FREE" },
    include: stickerInclude,
  });
}

export async function disableSticker(scope: Scope, stickerId: string) {
  const sticker = await findOwnedSticker(scope, stickerId);
  return db.sticker.update({
    where: { id: sticker.id },
    data: { status: "DISABLED" },
    include: stickerInclude,
  });
}

export async function enableSticker(scope: Scope, stickerId: string) {
  const sticker = await findOwnedSticker(scope, stickerId);
  return db.sticker.update({
    where: { id: sticker.id },
    data: { status: sticker.awardId ? "ASSIGNED" : "FREE" },
    include: stickerInclude,
  });
}

export type StickerResolution =
  | { kind: "redirect"; stickerId: string; awardId: string; slug: string }
  | {
      kind: "unavailable";
      stickerId: string | null;
      reason: "invalid" | "unknown" | "free" | "disabled" | "unpublished";
    };

/** Resolución pública de /t/[codigo]. Sin alcance: la pegatina es la credencial. */
export async function resolveStickerByCode(rawCode: string): Promise<StickerResolution> {
  const code = normalizeStickerCode(rawCode);
  if (!isValidStickerCode(code)) return { kind: "unavailable", stickerId: null, reason: "invalid" };
  const sticker = await db.sticker.findUnique({
    where: { code },
    select: {
      id: true,
      status: true,
      award: { select: { id: true, slug: true, status: true, deletedAt: true } },
    },
  });
  if (!sticker) return { kind: "unavailable", stickerId: null, reason: "unknown" };
  if (sticker.status === "DISABLED")
    return { kind: "unavailable", stickerId: sticker.id, reason: "disabled" };
  if (!sticker.award || sticker.status === "FREE") {
    return { kind: "unavailable", stickerId: sticker.id, reason: "free" };
  }
  if (sticker.award.status !== "PUBLISHED" || sticker.award.deletedAt) {
    return { kind: "unavailable", stickerId: sticker.id, reason: "unpublished" };
  }
  return {
    kind: "redirect",
    stickerId: sticker.id,
    awardId: sticker.award.id,
    slug: sticker.award.slug,
  };
}

/** Lote con sus pegatinas y los datos del premio, para la hoja y el ZIP. */
export async function getBatchForPrint(scope: Scope, batchId: string) {
  const organizationId = requireOrganization(scope);
  const batch = await db.stickerBatch.findFirst({
    where: { id: batchId, organizationId },
    include: {
      stickers: {
        orderBy: { code: "asc" },
        include: {
          award: {
            select: {
              id: true,
              title: true,
              recipientName: true,
              event: { select: { name: true, edition: true } },
            },
          },
        },
      },
    },
  });
  if (!batch) throw new NotFoundError("Lote no encontrado.");
  return batch;
}

/** Premios asignables (no borrados) agrupados por evento, para el selector. */
export async function listAssignableAwards(scope: Scope) {
  const organizationId = requireOrganization(scope);
  const events = await db.event.findMany({
    where: { organizationId },
    orderBy: { date: "desc" },
    select: {
      id: true,
      name: true,
      edition: true,
      awards: {
        where: { deletedAt: null },
        orderBy: { order: "asc" },
        select: { id: true, title: true, recipientName: true, status: true },
      },
    },
  });
  return events.filter((e) => e.awards.length > 0);
}
