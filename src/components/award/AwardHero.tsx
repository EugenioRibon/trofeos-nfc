import { t } from "@/lib/i18n";
import styles from "./AwardHero.module.css";

export interface AwardHeroProps {
  eventName: string;
  edition: string | null;
  title: string;
  recipientName: string;
  recipientTitle: string | null;
}

/**
 * Momento de revelación: evento, filete, nombre del premio y premiado,
 * en tres tiempos. Solo CSS; con "reducir movimiento" aparece de golpe.
 */
export function AwardHero({
  eventName,
  edition,
  title,
  recipientName,
  recipientTitle,
}: AwardHeroProps) {
  return (
    <header className={styles.hero}>
      <p className={`caps ${styles.event}`}>
        {eventName}
        {edition ? <span className={styles.edition}> · {edition}</span> : null}
      </p>
      <div className={styles.rule} aria-hidden="true" />
      <h1 className={styles.heading}>
        <span className={styles.title}>{title}</span>
        <span className={`caps ${styles.awardedTo}`}>{t.public.award.awardedTo}</span>
        <span className={styles.recipient}>{recipientName}</span>
      </h1>
      {recipientTitle ? <p className={styles.recipientTitle}>{recipientTitle}</p> : null}
    </header>
  );
}
