import { db } from "@/lib/db";
import { parseVariants } from "@/lib/media/variants";
import { NotFoundError } from "./errors";
import { requireOrganization, type Scope } from "./scope";

const publicInclude = {
  organization: { select: { id: true, name: true, slug: true, logoKey: true, accentColor: true } },
  event: {
    select: {
      id: true,
      name: true,
      edition: true,
      date: true,
      venue: true,
      sponsors: {
        orderBy: { order: "asc" as const },
        select: { id: true, name: true, logoKey: true },
      },
    },
  },
  media: {
    where: { deletedAt: null, processingStatus: "READY" as const },
    orderBy: { order: "asc" as const },
  },
};

type AwardWithRelations = NonNullable<
  Awaited<ReturnType<typeof db.award.findFirst<{ include: typeof publicInclude }>>>
>;

function shape(award: AwardWithRelations) {
  const video = award.media.find((m) => m.type === "VIDEO") ?? null;
  const photos = award.media.filter((m) => m.type === "PHOTO");
  return {
    ...award,
    video: video ? { ...video, variants: parseVariants(video.variants) } : null,
    photos: photos.map((p) => ({ ...p, variants: parseVariants(p.variants) })),
  };
}

/**
 * Lectura pública de un premio por slug. Solo publicados y no borrados; los
 * medios solo si están listos. Es la única consulta de la página pública.
 */
export async function getPublicAwardBySlug(slug: string) {
  const award = await db.award.findFirst({
    where: { slug, status: "PUBLISHED", deletedAt: null },
    include: publicInclude,
  });
  return award ? shape(award) : null;
}

/** Vista previa para el panel: mismo contenido, sin exigir publicación. */
export async function getAwardPreview(scope: Scope, awardId: string) {
  const organizationId = requireOrganization(scope);
  const award = await db.award.findFirst({
    where: { id: awardId, organizationId, deletedAt: null },
    include: publicInclude,
  });
  if (!award) throw new NotFoundError("Premio no encontrado.");
  return shape(award);
}

export type PublicAward = NonNullable<Awaited<ReturnType<typeof getPublicAwardBySlug>>>;

/** Comprueba si un medio puede servirse públicamente y devuelve sus variantes. */
export async function getDeliverableMedia(mediaId: string) {
  const media = await db.media.findFirst({
    where: {
      id: mediaId,
      deletedAt: null,
      processingStatus: "READY",
      award: { status: "PUBLISHED", deletedAt: null },
    },
    select: { id: true, variants: true, posterKey: true },
  });
  if (!media) return null;
  return { id: media.id, variants: parseVariants(media.variants), posterKey: media.posterKey };
}
