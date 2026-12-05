import { db } from "@/lib/db";
import { randomSlugSuffix, slugify } from "@/lib/codes";
import { t } from "@/lib/i18n";
import { NotFoundError, RuleError } from "./errors";
import { requireOrganization, type Scope } from "./scope";
import type { AwardFields, AwardInput } from "./schemas/awards";

const awardInclude = {
  event: { select: { id: true, name: true, edition: true, date: true } },
  media: { where: { deletedAt: null }, orderBy: { order: "asc" as const } },
  stickers: { where: { status: { not: "DISABLED" as const } }, select: { id: true, code: true } },
};

async function findOwnedAward(scope: Scope, awardId: string) {
  const organizationId = requireOrganization(scope);
  const award = await db.award.findFirst({
    where: { id: awardId, organizationId, deletedAt: null },
    include: awardInclude,
  });
  if (!award) throw new NotFoundError("Premio no encontrado.");
  return award;
}

export async function listAwardsByEvent(scope: Scope, eventId: string) {
  const organizationId = requireOrganization(scope);
  const event = await db.event.findFirst({ where: { id: eventId, organizationId } });
  if (!event) throw new NotFoundError("Evento no encontrado.");
  return db.award.findMany({
    where: { eventId, organizationId, deletedAt: null },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    include: {
      media: {
        where: { deletedAt: null },
        orderBy: { order: "asc" },
        select: { id: true, type: true, processingStatus: true, posterKey: true },
      },
      stickers: { where: { status: "ASSIGNED" }, select: { id: true, code: true } },
      _count: { select: { opens: true } },
    },
  });
}

export async function getAward(scope: Scope, awardId: string) {
  return findOwnedAward(scope, awardId);
}

/** Slug legible y único: premio + premiado + sufijo corto si ya existe. */
export async function generateUniqueSlug(title: string, recipientName: string): Promise<string> {
  const base = slugify(`${title} ${recipientName}`) || "premio";
  const existing = await db.award.findUnique({ where: { slug: base }, select: { id: true } });
  if (!existing) return base;
  for (let i = 0; i < 10; i++) {
    const candidate = `${base}-${randomSlugSuffix()}`;
    const clash = await db.award.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!clash) return candidate;
  }
  throw new Error("No se pudo generar un slug único.");
}

function fieldsToData(fields: AwardFields) {
  return {
    title: fields.title,
    recipientName: fields.recipientName,
    recipientTitle: fields.recipientTitle ?? null,
    category: fields.category ?? null,
    citation: fields.citation ?? null,
    visibility: fields.visibility,
  };
}

export async function createAward(scope: Scope, input: AwardInput) {
  const organizationId = requireOrganization(scope);
  const event = await db.event.findFirst({ where: { id: input.eventId, organizationId } });
  if (!event) throw new NotFoundError("Evento no encontrado.");
  const slug = await generateUniqueSlug(input.title, input.recipientName);
  const order =
    input.order ?? (await db.award.count({ where: { eventId: input.eventId, deletedAt: null } }));
  return db.award.create({
    data: { ...fieldsToData(input), organizationId, eventId: input.eventId, slug, order },
    include: awardInclude,
  });
}

export async function createAwardsBatch(scope: Scope, eventId: string, rows: AwardFields[]) {
  const organizationId = requireOrganization(scope);
  const event = await db.event.findFirst({ where: { id: eventId, organizationId } });
  if (!event) throw new NotFoundError("Evento no encontrado.");
  const start = await db.award.count({ where: { eventId, deletedAt: null } });
  const created = [];
  for (const [i, row] of rows.entries()) {
    const slug = await generateUniqueSlug(row.title, row.recipientName);
    created.push(
      await db.award.create({
        data: {
          ...fieldsToData(row),
          organizationId,
          eventId,
          slug,
          order: row.order ?? start + i,
        },
      }),
    );
  }
  return created;
}

export async function updateAward(scope: Scope, awardId: string, fields: AwardFields) {
  await findOwnedAward(scope, awardId);
  return db.award.update({
    where: { id: awardId },
    data: {
      ...fieldsToData(fields),
      ...(fields.order !== undefined ? { order: fields.order } : {}),
    },
    include: awardInclude,
  });
}

export async function setAwardConsent(scope: Scope, awardId: string, consentGiven: boolean) {
  await findOwnedAward(scope, awardId);
  return db.award.update({
    where: { id: awardId },
    data: { consentGiven, consentAt: consentGiven ? new Date() : null },
    include: awardInclude,
  });
}

/** Publicar exige consentimiento registrado. */
export async function publishAward(scope: Scope, awardId: string) {
  const award = await findOwnedAward(scope, awardId);
  if (!award.consentGiven) throw new RuleError(t.award.rules.consentRequired, "CONSENT_REQUIRED");
  return db.award.update({
    where: { id: awardId },
    data: { status: "PUBLISHED", publishedAt: award.publishedAt ?? new Date() },
    include: awardInclude,
  });
}

/** Despublicar retira la página y las redirecciones de inmediato. */
export async function unpublishAward(scope: Scope, awardId: string) {
  await findOwnedAward(scope, awardId);
  return db.award.update({
    where: { id: awardId },
    data: { status: "DRAFT" },
    include: awardInclude,
  });
}

/** Borrado lógico: el premio deja de servirse y sus pegatinas quedan libres. */
export async function softDeleteAward(scope: Scope, awardId: string) {
  await findOwnedAward(scope, awardId);
  await db.$transaction([
    db.award.update({ where: { id: awardId }, data: { deletedAt: new Date(), status: "DRAFT" } }),
    db.media.updateMany({ where: { awardId, deletedAt: null }, data: { deletedAt: new Date() } }),
    db.sticker.updateMany({
      where: { awardId, status: "ASSIGNED" },
      data: { awardId: null, status: "FREE" },
    }),
  ]);
}
