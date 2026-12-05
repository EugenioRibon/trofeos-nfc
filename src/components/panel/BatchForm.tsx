"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./BatchForm.module.css";

export function BatchForm({
  action,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const labels = t.sticker;
  return (
    <form action={formAction} className={styles.form}>
      <TextField
        id="batch-count"
        name="count"
        type="number"
        min={1}
        max={500}
        defaultValue={20}
        label={labels.batchCount}
        required
        error={errors["count"]?.[0]}
      />
      <TextField
        id="batch-label"
        name="label"
        label={labels.batchLabel}
        hint={labels.batchLabelHint}
        error={errors["label"]?.[0]}
      />
      <div className={styles.submit}>
        <Button type="submit" variant="primary" disabled={pending}>
          {labels.newBatch}
        </Button>
      </div>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
    </form>
  );
}
