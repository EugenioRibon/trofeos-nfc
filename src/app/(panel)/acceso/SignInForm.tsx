"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { authClient } from "@/lib/auth/client";
import { t } from "@/lib/i18n";
import styles from "./SignInForm.module.css";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const result = await authClient.signIn.email({
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    });
    setPending(false);
    if (result.error) {
      setError(result.error.status === 401 ? t.auth.invalidCredentials : t.common.unexpectedError);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className={styles.form}>
      <TextField
        id="email"
        name="email"
        type="email"
        label={t.auth.email}
        autoComplete="email"
        required
        autoFocus
      />
      <TextField
        id="password"
        name="password"
        type="password"
        label={t.auth.passwordLabel}
        autoComplete="current-password"
        required
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? t.auth.signingIn : t.auth.signIn}
      </Button>
    </form>
  );
}
