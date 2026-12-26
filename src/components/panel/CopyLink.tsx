"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import styles from "./CopyLink.module.css";

const noop = () => () => {};
/** Origen del navegador; vacío en el servidor para que la hidratación coincida. */
const useOrigin = () =>
  useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );

export function CopyLink({
  path,
  label,
  copiedLabel,
}: {
  path: string;
  label: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);
  const origin = useOrigin();
  const url = `${origin}${path}`;
  return (
    <div className={styles.row}>
      <code className={styles.url}>{url}</code>
      <Button
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(new URL(path, window.location.origin).toString());
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? copiedLabel : label}
      </Button>
    </div>
  );
}
