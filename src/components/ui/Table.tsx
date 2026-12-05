import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Table.module.css";

export function Table({
  children,
  ...rest
}: HTMLAttributes<HTMLTableElement> & { children: ReactNode }) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table} {...rest}>
        {children}
      </table>
    </div>
  );
}
