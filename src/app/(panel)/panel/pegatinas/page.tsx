import Link from "next/link";
import { requireSessionInfo } from "@/lib/auth/session";
import { formatDateLong } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Card, CardHeader } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { BatchForm } from "@/components/panel/BatchForm";
import { StickerTable } from "@/components/panel/StickerTable";
import type { StickerStatus } from "@/generated/prisma/enums";
import { listAssignableAwards, listBatches, listStickers } from "@/server/stickers";
import { assignStickerAction, createBatchAction, toggleStickerAction } from "./actions";
import styles from "./page.module.css";

export const metadata = { title: t.sticker.title };

const STATUSES: StickerStatus[] = ["FREE", "ASSIGNED", "DISABLED"];

export default async function StickersPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; lote?: string }>;
}) {
  const { estado, lote } = await searchParams;
  const { scope } = await requireSessionInfo("/panel/pegatinas");
  const status = STATUSES.find((s) => s === estado);
  const [stickers, batches, events] = await Promise.all([
    listStickers(scope, { ...(status ? { status } : {}), ...(lote ? { batchId: lote } : {}) }),
    listBatches(scope),
    listAssignableAwards(scope),
  ]);
  const labels = t.sticker;
  const filterHref = (next: { estado?: string; lote?: string }) => {
    const params = new URLSearchParams();
    const e = next.estado ?? estado;
    const l = next.lote ?? lote;
    if (e) params.set("estado", e);
    if (l) params.set("lote", l);
    const q = params.toString();
    return `/panel/pegatinas${q ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHeader title={labels.title} />
      <p className={styles.intro}>{labels.intro}</p>

      <Card>
        <CardHeader title={labels.newBatch} />
        <BatchForm action={createBatchAction} />
      </Card>

      {batches.length > 0 ? (
        <Card>
          <CardHeader title={labels.batches} />
          <ul className={styles.batches}>
            {batches.map((b) => (
              <li key={b.id} className={styles.batch}>
                <div>
                  <span className={styles.batchLabel}>{b.label ?? labels.batchUnlabeled}</span>
                  <span className={styles.muted}>
                    {" "}
                    · {formatDateLong(b.createdAt)} · {b._count.stickers}
                  </span>
                </div>
                <div className={styles.batchActions}>
                  <Link href={filterHref({ lote: b.id })} className={styles.link}>
                    {labels.all}
                  </Link>
                  <Link
                    href={`/imprimir/pegatinas/${b.id}`}
                    target="_blank"
                    className={styles.link}
                  >
                    {labels.sheet}
                  </Link>
                  <a href={`/panel/pegatinas/lotes/${b.id}/qr.zip`} className={styles.link}>
                    {labels.zip}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section className={styles.listSection}>
        <div className={styles.filters} aria-label={labels.filterStatus}>
          <Link
            href={filterHref({ estado: "" })}
            className={styles.filter}
            aria-current={!status ? "page" : undefined}
          >
            {labels.all}
          </Link>
          {STATUSES.map((s) => (
            <Link
              key={s}
              href={filterHref({ estado: s })}
              className={styles.filter}
              aria-current={status === s ? "page" : undefined}
            >
              {t.sticker.status[s]}
            </Link>
          ))}
          {lote ? (
            <Link href={filterHref({ lote: "" })} className={styles.filterClear}>
              {labels.filterBatch}: ×
            </Link>
          ) : null}
        </div>
        {batches.length === 0 ? (
          <Notice>{labels.empty}</Notice>
        ) : stickers.length === 0 ? (
          <Notice>{labels.noneMatching}</Notice>
        ) : (
          <StickerTable
            stickers={stickers.map((s) => ({
              id: s.id,
              code: s.code,
              status: s.status,
              award:
                s.award && !s.award.deletedAt
                  ? { id: s.award.id, title: s.award.title, recipientName: s.award.recipientName }
                  : null,
              batch: s.batch ? { id: s.batch.id, label: s.batch.label } : null,
            }))}
            events={events}
            assign={assignStickerAction}
            toggle={toggleStickerAction}
          />
        )}
      </section>
    </>
  );
}
