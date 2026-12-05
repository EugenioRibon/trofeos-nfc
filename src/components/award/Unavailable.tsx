import { t } from "@/lib/i18n";
import styles from "./Unavailable.module.css";

/** Página sobria para pegatinas libres o desactivadas y premios no publicados. */
export function Unavailable() {
  const labels = t.public.unavailable;
  return (
    <main className={`public-root ${styles.wrap}`}>
      <div className={styles.card}>
        <div className={styles.rule} aria-hidden="true" />
        <h1 className={styles.title}>{labels.title}</h1>
        <p className={styles.body}>{labels.body}</p>
        <p className={`caps ${styles.hint}`}>{labels.hint}</p>
      </div>
    </main>
  );
}
