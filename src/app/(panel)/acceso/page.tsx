import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { SignInForm } from "./SignInForm";
import styles from "./page.module.css";

export const metadata: Metadata = { title: t.auth.signInTitle, robots: { index: false } };

function safeNext(value: string | undefined): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/panel";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const target = safeNext(next);
  if (await getSessionInfo()) redirect(target);
  return (
    <main className={styles.wrap}>
      <div className={styles.card}>
        <p className="caps">{t.app.name}</p>
        <h1 className={styles.title}>{t.auth.signInTitle}</h1>
        <p className={styles.hint}>{t.auth.signInHint}</p>
        <SignInForm next={target} />
      </div>
    </main>
  );
}
