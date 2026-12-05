import type { CSSProperties } from "react";
import { AwardHero } from "@/components/award/AwardHero";
import { AwardSheet } from "@/components/award/AwardSheet";
import { Brand } from "@/components/award/Brand";
import { Gallery } from "@/components/award/Gallery";
import { ShareButton } from "@/components/award/ShareButton";
import { VideoPlayer } from "@/components/award/VideoPlayer";
import { excerpt, formatDateLong } from "@/lib/format";
import { t } from "@/lib/i18n";
import { photoSources, videoUrls } from "@/lib/media/urls";
import { PUBLIC_MEDIA_BASE } from "@/lib/media/variants";
import type { PublicAward } from "@/server/public";
import styles from "./AwardPage.module.css";

export function describeAward(award: PublicAward): string {
  if (award.citation) return excerpt(award.citation, 180);
  return `${award.title}. ${award.event.name}${award.event.edition ? `, ${award.event.edition}` : ""}.`;
}

/** Página completa del premio. La usan la ruta pública y la vista previa del panel. */
export function AwardPage({
  award,
  mediaBase = PUBLIC_MEDIA_BASE,
}: {
  award: PublicAward;
  mediaBase?: string;
}) {
  const labels = t.public.award;
  const video = award.video ? videoUrls(award.video.id, award.video.variants, mediaBase) : null;
  const photos = award.photos
    .map((p, i) => {
      const sources = photoSources(p.id, p.variants, mediaBase);
      return sources
        ? {
            id: p.id,
            ...sources,
            alt: `${labels.photosLabel}, ${i + 1} de ${award.photos.length}: ${award.recipientName}`,
          }
        : null;
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  return (
    <main
      className={`public-root ${styles.page}`}
      style={{ "--accent": award.organization.accentColor } as CSSProperties}
    >
      <AwardHero
        eventName={award.event.name}
        edition={award.event.edition}
        title={award.title}
        recipientName={award.recipientName}
        recipientTitle={award.recipientTitle}
      />

      <section className={styles.videoSection} aria-label={labels.playVideo}>
        {video ? (
          <VideoPlayer
            src={video.src}
            poster={video.poster}
            width={video.width}
            height={video.height}
            durationSec={award.video?.durationSec ?? null}
            title={`${award.title} · ${award.recipientName}`}
            playLabel={labels.playVideo}
          />
        ) : (
          <p className={styles.noVideo}>{labels.videoUnavailable}</p>
        )}
        <div className={styles.actions}>
          <ShareButton
            title={`${award.recipientName} · ${award.title}`}
            text={describeAward(award)}
            path={`/p/${award.slug}`}
            label={labels.share}
            copiedLabel={labels.shareCopied}
          />
        </div>
      </section>

      <AwardSheet
        category={award.category}
        citation={award.citation}
        dateText={formatDateLong(award.event.date)}
        venue={award.event.venue}
      />

      <Gallery photos={photos} heading={labels.photosLabel} closeLabel={t.common.back} />

      <Brand organization={award.organization} sponsors={award.event.sponsors} />
    </main>
  );
}
