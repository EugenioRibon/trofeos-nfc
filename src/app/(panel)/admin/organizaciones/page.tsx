import Link from "next/link";
import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { Table } from "@/components/ui/Table";
import { listOrganizations } from "@/server/organizations";
import styles from "../admin.module.css";

export const metadata = { title: t.admin.organizations };

export default async function OrganizationsPage() {
  const { scope } = await requireSessionInfo("/admin/organizaciones");
  const organizations = await listOrganizations(scope);
  return (
    <>
      <PageHeader
        title={t.admin.organizations}
        actions={
          <Link href="/admin/organizaciones/nueva" className={styles.primaryLink}>
            {t.admin.newOrganization}
          </Link>
        }
      />
      {organizations.length === 0 ? (
        <Notice>{t.common.none}</Notice>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>{t.org.name}</th>
              <th>{t.admin.slug}</th>
              <th>{t.org.accentColor}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {organizations.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link href={`/admin/organizaciones/${o.id}`}>{o.name}</Link>
                  <div className={styles.muted}>
                    {t.admin.counts(o._count.users, o._count.events, o._count.stickers)}
                  </div>
                </td>
                <td>
                  <code>{o.slug}</code>
                </td>
                <td>
                  <span className={styles.swatch} style={{ background: o.accentColor }} />{" "}
                  {o.accentColor}
                </td>
                <td></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
