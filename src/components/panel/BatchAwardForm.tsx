"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { parseAwardLines } from "@/lib/awards-batch";
import { t } from "@/lib/i18n";
import styles from "./AwardForms.module.css";

export function BatchAwardForm({
  action,
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [text, setText] = useState("");
  const [state, formAction, pending] = useActionState(async (prev: ActionState, data: FormData) => {
    const result = await action(prev, data);
    if (result?.ok) setText("");
    return result;
  }, null);
  const { rows } = parseAwardLines(text);
  const labels = t.awardPanel;
  return (
    <form action={formAction} className={styles.batch}>
      <TextArea
        id="batch-lines"
        name="lines"
        label={labels.batch}
        hint={labels.batchHint}
        placeholder={labels.batchPlaceholder}
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <div className={styles.batchFooter}>
        <span className={styles.preview}>
          {text.trim() ? labels.batchPreview(rows.length) : ""}
        </span>
        <Button type="submit" variant="primary" disabled={pending || rows.length === 0}>
          {labels.batchCreate}
        </Button>
      </div>
    </form>
  );
}
