"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CheckIcon, ShareIcon } from "@/components/ui/icons";

export interface ShareButtonProps {
  title: string;
  text: string;
  path: string;
  label: string;
  copiedLabel: string;
}

/** Compartir nativo cuando existe; si no, copia el enlace. */
export function ShareButton({ title, text, path, label, copiedLabel }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // cancelado o no disponible: se copia el enlace
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt(label, url);
    }
  };

  return (
    <Button onClick={share} icon={copied ? <CheckIcon /> : <ShareIcon />} aria-live="polite">
      {copied ? copiedLabel : label}
    </Button>
  );
}
