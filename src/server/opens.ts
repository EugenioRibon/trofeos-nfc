import { db } from "@/lib/db";
import type { DeviceOs, DeviceType, OpenSource } from "@/generated/prisma/enums";
import { NotFoundError } from "./errors";
import { requireOrganization, type Scope } from "./scope";

export interface OpenInput {
  stickerId: string;
  awardId: string | null;
  source: OpenSource;
  deviceType: DeviceType;
  deviceOs: DeviceOs;
}

/** Registra una apertura. Sin IP ni User-Agent. */
export async function recordOpen(input: OpenInput) {
  return db.open.create({ data: input });
}

export interface OpenStats {
  total: number;
  bySource: Record<OpenSource, number>;
  byDevice: Record<DeviceType, number>;
  byOs: Record<DeviceOs, number>;
  last7Days: number;
}

function emptyStats(): OpenStats {
  return {
    total: 0,
    bySource: { NFC: 0, QR: 0 },
    byDevice: { MOBILE: 0, TABLET: 0, DESKTOP: 0, OTHER: 0 },
    byOs: { IOS: 0, ANDROID: 0, OTHER: 0 },
    last7Days: 0,
  };
}

async function statsFor(where: { awardId: { in: string[] } }): Promise<OpenStats> {
  const stats = emptyStats();
  if (where.awardId.in.length === 0) return stats;
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [bySource, byDevice, byOs, last7] = await Promise.all([
    db.open.groupBy({ by: ["source"], where, _count: { _all: true } }),
    db.open.groupBy({ by: ["deviceType"], where, _count: { _all: true } }),
    db.open.groupBy({ by: ["deviceOs"], where, _count: { _all: true } }),
    db.open.count({ where: { ...where, occurredAt: { gte: since } } }),
  ]);
  for (const row of bySource) {
    stats.bySource[row.source] = row._count._all;
    stats.total += row._count._all;
  }
  for (const row of byDevice) stats.byDevice[row.deviceType] = row._count._all;
  for (const row of byOs) stats.byOs[row.deviceOs] = row._count._all;
  stats.last7Days = last7;
  return stats;
}

export async function opensForAward(scope: Scope, awardId: string) {
  const organizationId = requireOrganization(scope);
  const award = await db.award.findFirst({
    where: { id: awardId, organizationId },
    select: { id: true },
  });
  if (!award) throw new NotFoundError("Premio no encontrado.");
  const [stats, recent] = await Promise.all([
    statsFor({ awardId: { in: [award.id] } }),
    db.open.findMany({
      where: { awardId: award.id },
      orderBy: { occurredAt: "desc" },
      take: 50,
      include: { sticker: { select: { code: true } } },
    }),
  ]);
  return { stats, recent };
}

export async function opensForEvent(scope: Scope, eventId: string) {
  const organizationId = requireOrganization(scope);
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId },
    select: { id: true },
  });
  if (!event) throw new NotFoundError("Evento no encontrado.");
  const awards = await db.award.findMany({
    where: { eventId: event.id, deletedAt: null },
    select: { id: true, title: true, recipientName: true, slug: true },
    orderBy: { order: "asc" },
  });
  const ids = awards.map((a) => a.id);
  const [stats, perAward] = await Promise.all([
    statsFor({ awardId: { in: ids } }),
    ids.length
      ? db.open.groupBy({
          by: ["awardId"],
          where: { awardId: { in: ids } },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);
  const counts = new Map(perAward.map((r) => [r.awardId, r._count._all]));
  return {
    stats,
    awards: awards.map((a) => ({ ...a, opens: counts.get(a.id) ?? 0 })),
  };
}

/** Últimas aperturas de un evento, con premio y código de pegatina. */
export async function recentOpensForEvent(scope: Scope, eventId: string, take = 50) {
  const organizationId = requireOrganization(scope);
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId },
    select: { id: true },
  });
  if (!event) throw new NotFoundError("Evento no encontrado.");
  return db.open.findMany({
    where: { award: { eventId: event.id } },
    orderBy: { occurredAt: "desc" },
    take,
    include: {
      sticker: { select: { code: true } },
      award: { select: { id: true, title: true, recipientName: true } },
    },
  });
}
