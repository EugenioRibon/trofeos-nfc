import Link from "next/link";
import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { Card, CardHeader } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Table } from "@/components/ui/Table";
import { listEvents } from "@/server/events";
import { opensForEvent, recentOpensForEvent } from "@/server/opens";
import styles from "./page.module.css";

export const metadata = { title: t.activity.title };

const dateTime = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ evento?: string }>;
}) {
  const { evento } = await searchParams;
  const { scope } = await requireSessionInfo("/panel/actividad");
  const events = await listEvents(scope);
  const labels = t.activity;
  if (events.length === 0) {
    return (
      <>
        <PageHeader title={labels.title} />
        <Notice>{labels.noEvents}</Notice>
      </>
    );
  }
  const current = events.find((e) => e.id === evento) ?? events[0]!;
  const [{ stats, awards }, recent] = await Promise.all([
    opensForEvent(scope, current.id),
    recentOpensForEvent(scope, current.id, 40),
  ]);

  return (
    <>
      <PageHeader title={labels.title} />
      <p className={styles.intro}>{labels.intro}</p>

      <nav className={styles.events} aria-label={labels.event}>
        {events.map((e) => (
          <Link
            key={e.id}
            href={`/panel/actividad?evento=${e.id}`}
            className={styles.eventLink}
            aria-current={e.id === current.id ? "page" : undefined}
          >
            {e.name}
            {e.edition ? ` · ${e.edition}` : ""}
          </Link>
        ))}
      </nav>

      <div className={styles.stats}>
        <Stat label={labels.total} value={stats.total} />
        <Stat label={labels.last7} value={stats.last7Days} />
        <Stat
          label={labels.bySource}
          value={`NFC ${stats.bySource.NFC} · QR ${stats.bySource.QR}`}
        />
        <Stat
          label={labels.byOs}
          value={`iOS ${stats.byOs.IOS} · Android ${stats.byOs.ANDROID} · ${labels.osLabel.OTHER} ${stats.byOs.OTHER}`}
        />
        <Stat
          label={labels.byDevice}
          value={`${labels.deviceLabel.MOBILE} ${stats.byDevice.MOBILE} · ${labels.deviceLabel.TABLET} ${stats.byDevice.TABLET} · ${labels.deviceLabel.DESKTOP} ${stats.byDevice.DESKTOP}`}
        />
      </div>

      <Card>
        <CardHeader title={labels.perAward} />
        {awards.length === 0 ? (
          <Notice>{t.awardPanel.empty}</Notice>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{t.awardPanel.title}</th>
                <th>{t.awardPanel.recipientName}</th>
                <th>{labels.total}</th>
              </tr>
            </thead>
            <tbody>
              {awards.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/panel/premios/${a.id}`}>{a.title}</Link>
                  </td>
                  <td>{a.recipientName}</td>
                  <td className={styles.num}>{a.opens}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader title={labels.recent} />
        {recent.length === 0 ? (
          <Notice>{labels.noOpens}</Notice>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{labels.when}</th>
                <th>{t.awardPanel.title}</th>
                <th>{t.sticker.code}</th>
                <th>{labels.source}</th>
                <th>{labels.device}</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((o) => (
                <tr key={o.id}>
                  <td className={styles.num}>{dateTime.format(o.occurredAt)}</td>
                  <td>{o.award ? `${o.award.title} · ${o.award.recipientName}` : "—"}</td>
                  <td>
                    <code>{o.sticker.code}</code>
                  </td>
                  <td>{labels.sourceLabel[o.source]}</td>
                  <td>
                    {labels.deviceLabel[o.deviceType]} · {labels.osLabel[o.deviceOs]}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className={styles.stat}>
      <p className="caps">{label}</p>
      <p className={typeof value === "number" ? styles.statNumber : styles.statText}>{value}</p>
    </div>
  );
}
