"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import styles from "./CopyLink.module.css";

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
  const url =
    typeof window === "undefined" ? path : new URL(path, window.location.origin).toString();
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
