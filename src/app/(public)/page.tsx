import { t } from "@/lib/i18n";
import styles from "./home.module.css";

export default function HomePage() {
  return (
    <main className={`public-root ${styles.home}`}>
      <p className="caps">{t.app.name}</p>
      <h1 className={styles.title}>{t.app.tagline}</h1>
    </main>
  );
}
