"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { SelectField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import styles from "./AdminForms.module.css";

export function UserForm({
  organizations,
  action,
}: {
  organizations: { id: string; name: string }[];
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  const labels = t.admin;
  return (
    <form ref={formRef} action={formAction} className={styles.form}>
      <TextField
        id="user-name"
        name="name"
        label={t.org.name}
        required
        error={errors["name"]?.[0]}
      />
      <TextField
        id="user-email"
        name="email"
        type="email"
        label={t.auth.email}
        required
        error={errors["email"]?.[0]}
      />
      <TextField
        id="user-password"
        name="password"
        type="text"
        autoComplete="off"
        label={labels.initialPassword}
        hint={labels.initialPasswordHint}
        required
        minLength={10}
        error={errors["password"]?.[0]}
      />
      <SelectField id="user-role" name="role" label={labels.role} defaultValue="ORG_MEMBER">
        <option value="ORG_MEMBER">{labels.roles.ORG_MEMBER}</option>
        <option value="PLATFORM_ADMIN">{labels.roles.PLATFORM_ADMIN}</option>
      </SelectField>
      <SelectField
        id="user-org"
        name="organizationId"
        label={labels.organization}
        defaultValue=""
        error={errors["organizationId"]?.[0]}
      >
        <option value="">{labels.noOrganization}</option>
        {organizations.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </SelectField>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <div className={styles.submit}>
        <Button type="submit" variant="primary" disabled={pending}>
          {labels.newUser}
        </Button>
      </div>
    </form>
  );
}
