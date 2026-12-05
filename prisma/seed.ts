import "dotenv/config";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getStorage } from "@/lib/storage";
import { mediaOriginalKey, organizationLogoKey, sponsorLogoKey } from "@/lib/storage/keys";
import { createEvent } from "@/server/events";
import { createAward, publishAward, setAwardConsent } from "@/server/awards";
import { processMedia } from "@/server/media-processing";
import { createUserInternal } from "@/server/organizations";
import { scopeForOrganization } from "@/server/scope";
import { assignSticker, createStickerBatch, disableSticker } from "@/server/stickers";
import { makeLogo, makePhoto, makeSponsorLogo, makeVideo } from "./seed-assets";

/**
 * Datos de ejemplo: una organización ficticia con una gala jurídica, cinco
 * premios (cuatro publicados), vídeos y fotos sintéticos, pegatinas y
 * aperturas. Es idempotente: borra y recrea la organización de ejemplo.
 */

const ORG_SLUG = "fundacion-juridica-madrid";

const AWARDS = [
  {
    title: "Premio a la Trayectoria Jurídica",
    recipientName: "Carmen Olivares Lamadrid",
    recipientTitle: "Magistrada emérita del Tribunal Superior de Justicia de Madrid",
    category: "Trayectoria",
    citation:
      "Por cuatro décadas de servicio a la jurisdicción, una jurisprudencia que ha dado forma al derecho de familia en España y una generosidad constante con las generaciones que la siguieron.",
    publish: true,
  },
  {
    title: "Premio al Mejor Despacho de Litigación",
    recipientName: "Arrieta & Soler Abogados",
    recipientTitle: "Despacho especializado en litigación civil y mercantil",
    category: "Despachos",
    citation:
      "Por la calidad técnica de sus escritos, la defensa ejemplar de consumidores frente a cláusulas abusivas y una cultura de despacho que pone al cliente por delante de la cuenta de resultados.",
    publish: true,
  },
  {
    title: "Premio Joven Jurista",
    recipientName: "Ignacio Beltrán de Heredia",
    recipientTitle: "Letrado de la Administración de Justicia",
    category: "Jóvenes",
    citation:
      "Por una investigación sobre la ejecución hipotecaria que ya se cita en los juzgados y por una vocación de servicio público que honra a su promoción.",
    publish: true,
  },
  {
    title: "Premio a la Innovación en la Justicia",
    recipientName: "Oficina Judicial Digital de la Comunidad de Madrid",
    recipientTitle: "Dirección General de Infraestructuras Judiciales",
    category: "Innovación",
    citation:
      "Por haber reducido a la mitad los plazos de notificación con una herramienta construida escuchando a quienes la usan cada día.",
    publish: true,
  },
  {
    title: "Premio a la Defensa de los Derechos Humanos",
    recipientName: "Lucía Fernández-Montes",
    recipientTitle: "Abogada de oficio, Colegio de Abogados de Madrid",
    category: "Derechos Humanos",
    citation:
      "Por veinte años de turno de oficio en extranjería y una defensa incansable de quienes no tienen a nadie más.",
    publish: false, // borrador sin consentimiento: sirve para probar la regla
  },
];

const PHOTO_CAPTIONS = [
  "Momento de la entrega",
  "Discurso de agradecimiento",
  "Con el jurado y la presidencia",
  "Vista general de la sala",
];

async function resetSeedOrganization() {
  const env = getEnv();
  await db.user.deleteMany({
    where: { email: { in: [env.SEED_ADMIN_EMAIL, env.SEED_ORG_EMAIL] } },
  });
  const existing = await db.organization.findUnique({ where: { slug: ORG_SLUG } });
  if (existing) {
    const keys = await db.media.findMany({
      where: { organizationId: existing.id },
      select: { originalKey: true, variants: true },
    });
    const allKeys = keys
      .flatMap((m) => [
        m.originalKey,
        ...Object.values((m.variants as Record<string, { key?: string }>) ?? {}).map(
          (v) => v.key ?? "",
        ),
      ])
      .filter(Boolean);
    await getStorage()
      .deleteObjects(allKeys)
      .catch(() => undefined);
    await db.organization.delete({ where: { id: existing.id } });
  }
}

function randomPastDate(maxDays: number): Date {
  const ms = Math.random() * maxDays * 24 * 60 * 60 * 1000;
  return new Date(Date.now() - ms);
}

async function main() {
  const env = getEnv();
  const storage = getStorage();
  await storage.ensureBucket();
  console.log("Seed: limpiando datos de ejemplo anteriores…");
  await resetSeedOrganization();

  console.log("Seed: organización y usuarios…");
  const org = await db.organization.create({
    data: { name: "Fundación Jurídica de Madrid", slug: ORG_SLUG, accentColor: "#B08D57" },
  });
  const logoPath = await makeLogo("org-logo.png", "FJ", org.accentColor);
  const logoKey = organizationLogoKey(org.id, "png");
  await storage.uploadFile(logoKey, logoPath, "image/png");
  await db.organization.update({ where: { id: org.id }, data: { logoKey } });

  await createUserInternal({
    email: env.SEED_ADMIN_EMAIL,
    name: "Administración de la plataforma",
    password: env.SEED_ADMIN_PASSWORD,
    role: "PLATFORM_ADMIN",
  });
  await createUserInternal({
    email: env.SEED_ORG_EMAIL,
    name: "Equipo de la Fundación",
    password: env.SEED_ORG_PASSWORD,
    role: "ORG_MEMBER",
    organizationId: org.id,
  });

  const scope = scopeForOrganization(org.id);

  console.log("Seed: evento y patrocinadores…");
  const sponsorNames = [
    "Colegio de Abogados de Madrid",
    "Editorial Lex Nova",
    "Banca Privada Castellana",
  ];
  const sponsors = [];
  for (const [i, name] of sponsorNames.entries()) {
    const file = await makeSponsorLogo(`sponsor-${i}.png`, name);
    sponsors.push({ name, file, order: i });
  }
  const event = await createEvent(scope, {
    name: "Premios Jurídicos de Madrid",
    edition: "XII edición",
    date: new Date("2026-11-20T19:00:00+01:00"),
    venue: "Real Academia de Jurisprudencia y Legislación, Madrid",
    sponsors: sponsors.map((s) => ({ name: s.name, order: s.order })),
  });
  for (const [i, sponsor] of event.sponsors.entries()) {
    const key = sponsorLogoKey({ organizationId: org.id, extension: "png" });
    await storage.uploadFile(key, sponsors[i]!.file, "image/png");
    await db.sponsor.update({ where: { id: sponsor.id }, data: { logoKey: key } });
  }

  console.log("Seed: premios y medios (la primera vez tarda un poco: genera y procesa vídeos)…");
  const awardIds: string[] = [];
  for (const [i, spec] of AWARDS.entries()) {
    const award = await createAward(scope, {
      eventId: event.id,
      title: spec.title,
      recipientName: spec.recipientName,
      recipientTitle: spec.recipientTitle,
      category: spec.category,
      citation: spec.citation,
      visibility: i === 3 ? "UNLISTED" : "PUBLIC",
    });
    awardIds.push(award.id);

    // Vídeo
    const videoPath = await makeVideo(`video-${i}.mp4`, i);
    const video = await db.media.create({
      data: {
        organizationId: org.id,
        awardId: award.id,
        type: "VIDEO",
        originalKey: "pending",
        originalName: `discurso-${i + 1}.mp4`,
        mimeType: "video/mp4",
        processingStatus: "QUEUED",
        order: 0,
      },
    });
    const videoKey = mediaOriginalKey({
      organizationId: org.id,
      awardId: award.id,
      mediaId: video.id,
      extension: "mp4",
    });
    await storage.uploadFile(videoKey, videoPath, "video/mp4");
    await db.media.update({ where: { id: video.id }, data: { originalKey: videoKey } });
    await processMedia(video.id);

    // Fotos
    for (const [p, caption] of PHOTO_CAPTIONS.entries()) {
      const photoPath = await makePhoto(
        `photo-${i}-${p}.jpg`,
        `${caption} · ${spec.recipientName}`,
        i + p,
      );
      const photo = await db.media.create({
        data: {
          organizationId: org.id,
          awardId: award.id,
          type: "PHOTO",
          originalKey: "pending",
          originalName: `foto-${p + 1}.jpg`,
          mimeType: "image/jpeg",
          processingStatus: "QUEUED",
          order: p + 1,
        },
      });
      const photoKey = mediaOriginalKey({
        organizationId: org.id,
        awardId: award.id,
        mediaId: photo.id,
        extension: "jpg",
      });
      await storage.uploadFile(photoKey, photoPath, "image/jpeg");
      await db.media.update({ where: { id: photo.id }, data: { originalKey: photoKey } });
      await processMedia(photo.id);
    }

    if (spec.publish) {
      await setAwardConsent(scope, award.id, true);
      await publishAward(scope, award.id);
    }
    console.log(`  · ${spec.title} (${spec.publish ? "publicado" : "borrador"})`);
  }

  console.log("Seed: pegatinas…");
  const batch = await createStickerBatch(scope, { count: 12, label: "Gala 2026" });
  const stickers = batch.stickers;
  const published = AWARDS.map((a, i) => (a.publish ? awardIds[i]! : null)).filter(
    (x): x is string => Boolean(x),
  );
  for (const [i, awardId] of published.entries()) {
    await assignSticker(scope, stickers[i]!.id, awardId);
  }
  await disableSticker(scope, stickers[published.length]!.id);

  console.log("Seed: aperturas…");
  const opens = [];
  for (const [i, awardId] of published.entries()) {
    const sticker = stickers[i]!;
    const n = 40 + Math.floor(Math.random() * 80);
    for (let k = 0; k < n; k++) {
      const ios = Math.random() < 0.55;
      opens.push({
        stickerId: sticker.id,
        awardId,
        occurredAt: randomPastDate(30),
        source: Math.random() < 0.7 ? ("NFC" as const) : ("QR" as const),
        deviceType: Math.random() < 0.9 ? ("MOBILE" as const) : ("DESKTOP" as const),
        deviceOs: ios ? ("IOS" as const) : ("ANDROID" as const),
      });
    }
  }
  await db.open.createMany({ data: opens });

  const assigned = await db.sticker.findMany({
    where: { organizationId: org.id, status: "ASSIGNED" },
    include: { award: { select: { slug: true, title: true } } },
    orderBy: { code: "asc" },
  });
  console.log("\nSeed completado.");
  console.log(`  Admin plataforma: ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
  console.log(`  Organizador:      ${env.SEED_ORG_EMAIL} / ${env.SEED_ORG_PASSWORD}`);
  console.log("  Pegatinas asignadas:");
  for (const s of assigned) {
    console.log(`    ${env.APP_URL}/t/${s.code}  →  /p/${s.award?.slug}  (${s.award?.title})`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
