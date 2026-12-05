import Link from "next/link";
import type { ReactNode } from "react";
import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { Notice } from "@/components/ui/Notice";
import { PanelNav } from "@/components/panel/PanelNav";
import { SignOutButton } from "@/components/panel/SignOutButton";
import styles from "../panel/layout.module.css";

/** Área de plataforma: solo para el rol PLATFORM_ADMIN. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { scope, user } = await requireSessionInfo("/admin");
  const allowed = scope.role === "PLATFORM_ADMIN";
  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <Link href="/admin" className={styles.appName}>
            {t.app.name}
          </Link>
          <span className={styles.orgName}>{t.admin.title}</span>
        </div>
        {allowed ? (
          <PanelNav
            items={[
              { href: "/admin/organizaciones", label: t.admin.organizations },
              { href: "/admin/usuarios", label: t.admin.users },
            ]}
          />
        ) : null}
        <div className={styles.user}>
          <Link href="/panel" className={styles.adminLink}>
            {t.admin.backToPanel}
          </Link>
          <span className={styles.userName}>{user.name}</span>
          <SignOutButton label={t.auth.signOut} />
        </div>
      </header>
      <main className={styles.main}>
        {allowed ? children : <Notice tone="error">{t.admin.forbidden}</Notice>}
      </main>
    </div>
  );
}
