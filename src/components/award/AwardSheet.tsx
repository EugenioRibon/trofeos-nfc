import { t } from "@/lib/i18n";
import styles from "./AwardSheet.module.css";

export interface AwardSheetProps {
  category: string | null;
  citation: string | null;
  dateText: string;
  venue: string | null;
}

/** Ficha del premio: motivación como texto principal y datos en una tabla fina. */
export function AwardSheet({ category, citation, dateText, venue }: AwardSheetProps) {
  const labels = t.public.award;
  return (
    <section className={styles.sheet} aria-label={labels.citationLabel}>
      {citation ? <blockquote className={styles.citation}>{citation}</blockquote> : null}
      <dl className={styles.facts}>
        {category ? (
          <div className={styles.fact}>
            <dt className="caps">{labels.categoryLabel}</dt>
            <dd>{category}</dd>
          </div>
        ) : null}
        <div className={styles.fact}>
          <dt className="caps">{labels.dateLabel}</dt>
          <dd>{dateText}</dd>
        </div>
        {venue ? (
          <div className={styles.fact}>
            <dt className="caps">{labels.venueLabel}</dt>
            <dd>{venue}</dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
