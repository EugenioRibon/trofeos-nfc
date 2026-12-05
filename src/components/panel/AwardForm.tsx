"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./AwardForm.module.css";

export interface AwardFormValues {
  title: string;
  recipientName: string;
  recipientTitle: string;
  category: string;
  citation: string;
  visibility: "PUBLIC" | "UNLISTED";
}

export function AwardForm({
  initial,
  action,
}: {
  initial: AwardFormValues;
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const labels = t.awardPanel;
  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.grid}>
        <TextField
          id="title"
          name="title"
          label={labels.title}
          defaultValue={initial.title}
          required
          error={errors["title"]?.[0]}
        />
        <TextField
          id="recipientName"
          name="recipientName"
          label={labels.recipientName}
          defaultValue={initial.recipientName}
          required
          error={errors["recipientName"]?.[0]}
        />
        <TextField
          id="recipientTitle"
          name="recipientTitle"
          label={labels.recipientTitle}
          defaultValue={initial.recipientTitle}
          error={errors["recipientTitle"]?.[0]}
        />
        <TextField
          id="category"
          name="category"
          label={labels.category}
          defaultValue={initial.category}
          error={errors["category"]?.[0]}
        />
      </div>
      <TextArea
        id="citation"
        name="citation"
        label={labels.citation}
        defaultValue={initial.citation}
        rows={5}
        error={errors["citation"]?.[0]}
      />
      <SelectField
        id="visibility"
        name="visibility"
        label={labels.visibility}
        hint={labels.visibilityHint}
        defaultValue={initial.visibility}
      >
        <option value="PUBLIC">{t.award.visibility.PUBLIC}</option>
        <option value="UNLISTED">{t.award.visibility.UNLISTED}</option>
      </SelectField>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <div className={styles.submit}>
        <Button type="submit" variant="primary" disabled={pending}>
          {t.common.save}
        </Button>
      </div>
    </form>
  );
}
