import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionInfo, requireSessionInfo } from "@/lib/auth/session";
import { formatDateLong } from "@/lib/format";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Table } from "@/components/ui/Table";
import { BatchAwardForm } from "@/components/panel/BatchAwardForm";
import { QuickAddAwardForm } from "@/components/panel/QuickAddAwardForm";
import { listAwardsByEvent } from "@/server/awards";
import { NotFoundError } from "@/server/errors";
import { getEvent } from "@/server/events";
import { createAwardAction, createAwardsBatchAction } from "../../premios/actions";
import styles from "./page.module.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const info = await getSessionInfo();
  const event = info ? await getEvent(info.scope, id).catch(() => null) : null;
  return { title: event?.name ?? t.panel.events };
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { scope } = await requireSessionInfo(`/panel/eventos/${id}`);
  const event = await getEvent(scope, id).catch((err) => {
    if (err instanceof NotFoundError) notFound();
    throw err;
  });
  const awards = await listAwardsByEvent(scope, event.id);
  const labels = t.awardPanel;

  return (
    <>
      <PageHeader
        title={event.name}
        eyebrow={`${event.edition ? `${event.edition} · ` : ""}${formatDateLong(event.date)}${event.venue ? ` · ${event.venue}` : ""}`}
        back={{ href: "/panel/eventos", label: t.panel.backToEvents }}
        actions={
          <Link href={`/panel/eventos/${event.id}/editar`} className={styles.secondaryLink}>
            {t.event.edit}
          </Link>
        }
      />

      <Card>
        <CardHeader title={labels.quickAdd} description={labels.quickAddHint} />
        <QuickAddAwardForm action={createAwardAction.bind(null, event.id)} />
      </Card>

      <section className={styles.listSection}>
        <h2 className={styles.listTitle}>{labels.list}</h2>
        {awards.length === 0 ? (
          <Notice>{labels.empty}</Notice>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{labels.order}</th>
                <th>{labels.title}</th>
                <th>{labels.recipientName}</th>
                <th>{labels.status}</th>
                <th>{labels.media}</th>
                <th>{labels.stickers}</th>
                <th>{labels.opens}</th>
              </tr>
            </thead>
            <tbody>
              {awards.map((a, i) => {
                const video = a.media.find((m) => m.type === "VIDEO");
                const photos = a.media.filter((m) => m.type === "PHOTO").length;
                return (
                  <tr key={a.id}>
                    <td className={styles.num}>{i + 1}</td>
                    <td>
                      <Link href={`/panel/premios/${a.id}`}>{a.title}</Link>
                      {a.category ? <div className={styles.muted}>{a.category}</div> : null}
                    </td>
                    <td>
                      {a.recipientName}
                      {a.recipientTitle ? (
                        <div className={styles.muted}>{a.recipientTitle}</div>
                      ) : null}
                    </td>
                    <td>
                      <Badge tone={a.status === "PUBLISHED" ? "success" : "neutral"}>
                        {t.award.status[a.status]}
                      </Badge>
                    </td>
                    <td className={styles.muted}>
                      {video
                        ? `${t.media.status[video.processingStatus] === "Listo" ? "Vídeo" : `Vídeo (${t.media.status[video.processingStatus].toLowerCase()})`}`
                        : "Sin vídeo"}
                      {photos ? ` · ${photos} ${photos === 1 ? "foto" : "fotos"}` : ""}
                    </td>
                    <td className={styles.codes}>
                      {a.stickers.length ? a.stickers.map((s) => s.code).join(", ") : "—"}
                    </td>
                    <td className={styles.num}>{a._count.opens}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>

      <Card>
        <CardHeader title={labels.batch} />
        <BatchAwardForm action={createAwardsBatchAction.bind(null, event.id)} />
      </Card>
    </>
  );
}
