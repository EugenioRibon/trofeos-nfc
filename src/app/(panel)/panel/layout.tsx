import Link from "next/link";
import type { ReactNode } from "react";
import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { db } from "@/lib/db";
import { Notice } from "@/components/ui/Notice";
import { SignOutButton } from "@/components/panel/SignOutButton";
import { PanelNav } from "@/components/panel/PanelNav";
import styles from "./layout.module.css";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { scope, user } = await requireSessionInfo("/panel");
  const organization = scope.organizationId
    ? await db.organization.findUnique({
        where: { id: scope.organizationId },
        select: { name: true },
      })
    : null;

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <Link href="/panel" className={styles.appName}>
            {t.app.name}
          </Link>
          {organization ? <span className={styles.orgName}>{organization.name}</span> : null}
        </div>
        <PanelNav
          items={[
            { href: "/panel/eventos", label: t.panel.events },
            { href: "/panel/pegatinas", label: t.panel.stickers },
            { href: "/panel/actividad", label: t.panel.activity },
            { href: "/panel/organizacion", label: t.panel.organization },
          ]}
        />
        <div className={styles.user}>
          {scope.role === "PLATFORM_ADMIN" ? (
            <Link href="/admin" className={styles.adminLink}>
              {t.panel.admin}
            </Link>
          ) : null}
          <span className={styles.userName}>{user.name}</span>
          <SignOutButton label={t.auth.signOut} />
        </div>
      </header>
      <main className={styles.main}>
        {organization ? children : <Notice tone="error">{t.panel.noOrganization}</Notice>}
      </main>
    </div>
  );
}
