"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./PublishControls.module.css";

interface Props {
  awardId: string;
  status: "DRAFT" | "PUBLISHED";
  consentGiven: boolean;
  publish: (awardId: string) => Promise<ActionState>;
  unpublish: (awardId: string) => Promise<ActionState>;
  remove: (awardId: string) => Promise<void>;
}

export function PublishControls({
  awardId,
  status,
  consentGiven,
  publish,
  unpublish,
  remove,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState<ActionState>(null);
  const labels = t.awardPanel;

  const run = (fn: (id: string) => Promise<ActionState>) =>
    start(async () => {
      const result = await fn(awardId);
      setState(result);
      if (result?.ok) router.refresh();
    });

  return (
    <div className={styles.controls}>
      {status === "PUBLISHED" ? (
        <Button onClick={() => run(unpublish)} disabled={pending}>
          {labels.unpublish}
        </Button>
      ) : (
        <Button
          variant="primary"
          onClick={() => run(publish)}
          disabled={pending || !consentGiven}
          title={consentGiven ? undefined : t.award.rules.consentRequired}
        >
          {labels.publish}
        </Button>
      )}
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <div className={styles.danger}>
        <ConfirmButton
          variant="ghost"
          size="sm"
          message={labels.deleteConfirm}
          confirmLabel={t.common.delete}
          cancelLabel={t.common.cancel}
          onConfirm={() => remove(awardId)}
        >
          {labels.delete}
        </ConfirmButton>
      </div>
    </div>
  );
}
