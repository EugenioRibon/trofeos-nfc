"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./AdminForms.module.css";

export function OrganizationForm({
  initial,
  action,
  submitLabel,
}: {
  initial: { name: string; slug: string; accentColor: string };
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  return (
    <form action={formAction} className={styles.form}>
      <TextField
        id="org-name"
        name="name"
        label={t.org.name}
        defaultValue={initial.name}
        required
        error={errors["name"]?.[0]}
      />
      <TextField
        id="org-slug"
        name="slug"
        label={t.admin.slug}
        hint={t.admin.slugHint}
        defaultValue={initial.slug}
        required
        error={errors["slug"]?.[0]}
      />
      <TextField
        id="org-color"
        name="accentColor"
        label={t.org.accentColor}
        defaultValue={initial.accentColor}
        pattern="^#[0-9a-fA-F]{6}$"
        error={errors["accentColor"]?.[0]}
      />
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <div className={styles.submit}>
        <Button type="submit" variant="primary" disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
