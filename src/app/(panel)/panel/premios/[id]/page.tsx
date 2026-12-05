import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionInfo, requireSessionInfo } from "@/lib/auth/session";
import { formatDateLong } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { AwardForm } from "@/components/panel/AwardForm";
import { ConsentToggle } from "@/components/panel/ConsentToggle";
import { CopyLink } from "@/components/panel/CopyLink";
import { MediaList } from "@/components/panel/MediaList";
import { MediaUploader } from "@/components/panel/MediaUploader";
import { PublishControls } from "@/components/panel/PublishControls";
import { getAward } from "@/server/awards";
import { NotFoundError } from "@/server/errors";
import { opensForAward } from "@/server/opens";
import { PHOTO_MIME_TYPES, VIDEO_MIME_TYPES } from "@/server/schemas/media";
import {
  completeMediaUploadAction,
  deleteAwardAction,
  deleteMediaAction,
  mediaStatusAction,
  moveMediaAction,
  publishAwardAction,
  requestMediaUploadAction,
  retryMediaAction,
  setConsentAction,
  unpublishAwardAction,
  updateAwardAction,
} from "../actions";
import styles from "./page.module.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const info = await getSessionInfo();
  const award = info ? await getAward(info.scope, id).catch(() => null) : null;
  return { title: award ? `${award.title} · ${award.recipientName}` : t.panel.awards };
}

export default async function AwardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { scope } = await requireSessionInfo(`/panel/premios/${id}`);
  const award = await getAward(scope, id).catch((err) => {
    if (err instanceof NotFoundError) notFound();
    throw err;
  });
  const { stats } = await opensForAward(scope, award.id);
  const labels = t.awardPanel;
  const video = award.media.filter((m) => m.type === "VIDEO");
  const photos = award.media.filter((m) => m.type === "PHOTO");
  const hasVideo = video.some((m) => m.processingStatus !== "FAILED");

  return (
    <>
      <PageHeader
        title={award.title}
        eyebrow={award.recipientName}
        back={{ href: `/panel/eventos/${award.eventId}`, label: t.panel.backToEvent }}
        actions={
          <Link href={`/panel/premios/${award.id}/vista-previa`} className={styles.secondaryLink}>
            {labels.preview}
          </Link>
        }
      />

      <div className={styles.layout}>
        <div className={styles.main}>
          <Card>
            <CardHeader title={labels.details} />
            <AwardForm
              initial={{
                title: award.title,
                recipientName: award.recipientName,
                recipientTitle: award.recipientTitle ?? "",
                category: award.category ?? "",
                citation: award.citation ?? "",
                visibility: award.visibility,
              }}
              action={updateAwardAction.bind(null, award.id)}
            />
          </Card>

          <Card>
            <CardHeader title={labels.video} />
            <MediaList
              awardId={award.id}
              items={video}
              onDelete={deleteMediaAction}
              onRetry={retryMediaAction}
            />
            {!hasVideo ? (
              <MediaUploader
                awardId={award.id}
                type="VIDEO"
                accept={VIDEO_MIME_TYPES.join(",")}
                label={t.mediaPanel.uploadVideo}
                hint={t.mediaPanel.videoHint}
                request={requestMediaUploadAction}
                complete={completeMediaUploadAction}
                status={mediaStatusAction}
              />
            ) : null}
          </Card>

          <Card>
            <CardHeader title={labels.photos} />
            <MediaList
              awardId={award.id}
              items={photos}
              onDelete={deleteMediaAction}
              onRetry={retryMediaAction}
              onMove={moveMediaAction}
            />
            <MediaUploader
              awardId={award.id}
              type="PHOTO"
              accept={PHOTO_MIME_TYPES.join(",")}
              multiple
              label={t.mediaPanel.uploadPhotos}
              hint={t.mediaPanel.photosHint}
              request={requestMediaUploadAction}
              complete={completeMediaUploadAction}
              status={mediaStatusAction}
            />
          </Card>
        </div>

        <aside className={styles.side}>
          <Card>
            <CardHeader
              title={t.award.status[award.status]}
              actions={
                <Badge tone={award.status === "PUBLISHED" ? "success" : "neutral"}>
                  {t.award.visibility[award.visibility]}
                </Badge>
              }
            />
            <ConsentToggle
              awardId={award.id}
              checked={award.consentGiven}
              label={labels.consent}
              hint={
                award.consentAt
                  ? labels.consentAt(formatDateLong(award.consentAt))
                  : labels.consentHint
              }
              action={setConsentAction}
            />
            <PublishControls
              awardId={award.id}
              status={award.status}
              consentGiven={award.consentGiven}
              publish={publishAwardAction}
              unpublish={unpublishAwardAction}
              remove={deleteAwardAction}
            />
          </Card>

          <Card>
            <CardHeader title={labels.publicLink} />
            <CopyLink
              path={`/p/${award.slug}`}
              label={labels.copyLink}
              copiedLabel={t.public.award.shareCopied}
            />
          </Card>

          <Card>
            <CardHeader title={labels.stickers} />
            {award.stickers.length ? (
              <ul className={styles.codes}>
                {award.stickers.map((s) => (
                  <li key={s.id}>
                    <code>{s.code}</code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>{labels.noStickers}</p>
            )}
          </Card>

          <Card>
            <CardHeader title={labels.opens} />
            <p className={styles.bigNumber}>{stats.total}</p>
            <p className={styles.muted}>
              NFC {stats.bySource.NFC} · QR {stats.bySource.QR} · iOS {stats.byOs.IOS} · Android{" "}
              {stats.byOs.ANDROID}
            </p>
          </Card>
        </aside>
      </div>
    </>
  );
}
