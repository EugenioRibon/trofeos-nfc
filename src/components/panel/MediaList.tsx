import type { Media } from "@/generated/prisma/client";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { formatDuration } from "@/lib/format";
import { t } from "@/lib/i18n";
import { mediaVariantUrl, PANEL_MEDIA_BASE, parseVariants } from "@/lib/media/variants";
import styles from "./MediaList.module.css";

const TONES: Record<Media["processingStatus"], BadgeTone> = {
  UPLOADING: "neutral",
  QUEUED: "warning",
  PROCESSING: "warning",
  READY: "success",
  FAILED: "danger",
};

interface Props {
  awardId: string;
  items: Media[];
  onDelete: (awardId: string, mediaId: string) => Promise<void>;
  onRetry: (awardId: string, mediaId: string) => Promise<void>;
  onMove?: (awardId: string, mediaId: string, direction: "up" | "down") => Promise<void>;
}

/** Lista de medios con miniatura, estado y acciones (formularios con acciones de servidor). */
export function MediaList({ awardId, items, onDelete, onRetry, onMove }: Props) {
  const labels = t.mediaPanel;
  if (items.length === 0) return null;
  return (
    <ul className={styles.list}>
      {items.map((m, i) => {
        const variants = parseVariants(m.variants);
        const thumb = variants["poster"] ?? variants["w480"];
        const thumbUrl =
          m.processingStatus === "READY" && thumb
            ? mediaVariantUrl(m.id, variants["poster"] ? "poster" : "w480", thumb, PANEL_MEDIA_BASE)
            : null;
        return (
          <li key={m.id} className={styles.item}>
            <div className={styles.thumb}>
              {thumbUrl ? (
                <img src={thumbUrl} alt="" />
              ) : (
                <span className={styles.placeholder}>{t.media.status[m.processingStatus]}</span>
              )}
            </div>
            <div className={styles.meta}>
              <span className={styles.name}>{m.originalName ?? m.id}</span>
              <span className={styles.badges}>
                <Badge tone={TONES[m.processingStatus]}>{t.media.status[m.processingStatus]}</Badge>
                {m.durationSec ? (
                  <span className={styles.muted}>{formatDuration(m.durationSec)}</span>
                ) : null}
                {m.width && m.height ? (
                  <span className={styles.muted}>
                    {m.width}×{m.height}
                  </span>
                ) : null}
              </span>
              {m.processingStatus === "FAILED" && m.processingError ? (
                <span className={styles.error}>{m.processingError}</span>
              ) : null}
            </div>
            <div className={styles.actions}>
              {onMove && i > 0 ? (
                <form action={onMove.bind(null, awardId, m.id, "up")}>
                  <button type="submit" className={styles.action}>
                    {labels.moveUp}
                  </button>
                </form>
              ) : null}
              {onMove && i < items.length - 1 ? (
                <form action={onMove.bind(null, awardId, m.id, "down")}>
                  <button type="submit" className={styles.action}>
                    {labels.moveDown}
                  </button>
                </form>
              ) : null}
              {m.processingStatus === "FAILED" ? (
                <form action={onRetry.bind(null, awardId, m.id)}>
                  <button type="submit" className={styles.action}>
                    {labels.retry}
                  </button>
                </form>
              ) : null}
              <form action={onDelete.bind(null, awardId, m.id)}>
                <button type="submit" className={`${styles.action} ${styles.remove}`}>
                  {labels.remove}
                </button>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
