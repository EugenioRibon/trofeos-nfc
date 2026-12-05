"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./AwardForms.module.css";

export function QuickAddAwardForm({
  action,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  const labels = t.awardPanel;
  return (
    <form ref={formRef} action={formAction} className={styles.quick}>
      <TextField
        id="qa-title"
        name="title"
        label={labels.title}
        required
        error={errors["title"]?.[0]}
      />
      <TextField
        id="qa-recipient"
        name="recipientName"
        label={labels.recipientName}
        required
        error={errors["recipientName"]?.[0]}
      />
      <TextField
        id="qa-recipientTitle"
        name="recipientTitle"
        label={labels.recipientTitle}
        error={errors["recipientTitle"]?.[0]}
      />
      <TextField
        id="qa-category"
        name="category"
        label={labels.category}
        error={errors["category"]?.[0]}
      />
      {state && !state.ok ? (
        <div className={styles.full}>
          <Notice tone="error">{state.message}</Notice>
        </div>
      ) : null}
      <div className={styles.full}>
        <Button type="submit" variant="primary" disabled={pending}>
          {labels.add}
        </Button>
      </div>
    </form>
  );
}
