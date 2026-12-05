import { db } from "@/lib/db";
import { NotFoundError } from "./errors";
import { requireOrganization, type Scope } from "./scope";
import type { EventInput } from "./schemas/events";

export async function listEvents(scope: Scope) {
  const organizationId = requireOrganization(scope);
  return db.event.findMany({
    where: { organizationId },
    orderBy: { date: "desc" },
    include: {
      _count: { select: { awards: { where: { deletedAt: null } } } },
    },
  });
}

export async function getEvent(scope: Scope, eventId: string) {
  const organizationId = requireOrganization(scope);
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId },
    include: { sponsors: { orderBy: { order: "asc" } } },
  });
  if (!event) throw new NotFoundError("Evento no encontrado.");
  return event;
}

export async function createEvent(scope: Scope, input: EventInput) {
  const organizationId = requireOrganization(scope);
  return db.event.create({
    data: {
      organizationId,
      name: input.name,
      edition: input.edition ?? null,
      date: input.date,
      venue: input.venue ?? null,
      sponsors: {
        create: input.sponsors.map((s, i) => ({
          name: s.name,
          logoKey: s.logoKey ?? null,
          order: s.order ?? i,
        })),
      },
    },
    include: { sponsors: { orderBy: { order: "asc" } } },
  });
}

export async function updateEvent(scope: Scope, eventId: string, input: EventInput) {
  await getEvent(scope, eventId); // comprueba organización
  const keepIds = input.sponsors.map((s) => s.id).filter((id): id is string => Boolean(id));
  return db.$transaction(async (tx) => {
    await tx.sponsor.deleteMany({ where: { eventId, id: { notIn: keepIds } } });
    for (const [i, s] of input.sponsors.entries()) {
      const data = { name: s.name, logoKey: s.logoKey ?? null, order: s.order ?? i };
      if (s.id) {
        await tx.sponsor.updateMany({ where: { id: s.id, eventId }, data });
      } else {
        await tx.sponsor.create({ data: { ...data, eventId } });
      }
    }
    return tx.event.update({
      where: { id: eventId },
      data: {
        name: input.name,
        edition: input.edition ?? null,
        date: input.date,
        venue: input.venue ?? null,
      },
      include: { sponsors: { orderBy: { order: "asc" } } },
    });
  });
}
