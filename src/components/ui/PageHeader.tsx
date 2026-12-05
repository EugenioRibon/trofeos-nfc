import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

export function PageHeader({
  title,
  eyebrow,
  back,
  actions,
}: {
  title: string;
  eyebrow?: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div>
        {back ? (
          <Link href={back.href} className={styles.back}>
            ← {back.label}
          </Link>
        ) : null}
        {eyebrow ? <p className="caps">{eyebrow}</p> : null}
        <h1 className={styles.title}>{title}</h1>
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
