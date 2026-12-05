import Link from "next/link";
import { requireSessionInfo } from "@/lib/auth/session";
import { formatDateLong } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PageHeader } from "@/components/ui/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { listEvents } from "@/server/events";
import styles from "./page.module.css";

export const metadata = { title: t.panel.events };

export default async function EventsPage() {
  const { scope } = await requireSessionInfo("/panel/eventos");
  const events = await listEvents(scope);
  return (
    <>
      <PageHeader
        title={t.panel.events}
        actions={
          <Link href="/panel/eventos/nuevo" className={styles.primaryLink}>
            {t.event.new}
          </Link>
        }
      />
      {events.length === 0 ? (
        <Notice>{t.event.empty}</Notice>
      ) : (
        <ul className={styles.list}>
          {events.map((event) => (
            <li key={event.id}>
              <Link href={`/panel/eventos/${event.id}`} className={styles.card}>
                <p className="caps">{event.edition ?? " "}</p>
                <h2 className={styles.cardTitle}>{event.name}</h2>
                <p className={styles.cardMeta}>
                  {formatDateLong(event.date)}
                  {event.venue ? ` · ${event.venue}` : ""}
                </p>
                <p className={styles.cardCount}>{t.event.awardsCount(event._count.awards)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
