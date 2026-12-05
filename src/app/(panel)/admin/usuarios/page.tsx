import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Table } from "@/components/ui/Table";
import { UserForm } from "@/components/panel/UserForm";
import { listOrganizations, listUsers } from "@/server/organizations";
import { createUserAction } from "../actions";

export const metadata = { title: t.admin.users };

export default async function UsersPage() {
  const { scope } = await requireSessionInfo("/admin/usuarios");
  const [users, organizations] = await Promise.all([listUsers(scope), listOrganizations(scope)]);
  const labels = t.admin;
  return (
    <>
      <PageHeader title={labels.users} />
      <Table>
        <thead>
          <tr>
            <th>{t.org.name}</th>
            <th>{t.auth.email}</th>
            <th>{labels.role}</th>
            <th>{labels.organization}</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}</td>
              <td>{u.email}</td>
              <td>
                <Badge tone={u.role === "PLATFORM_ADMIN" ? "accent" : "neutral"}>
                  {labels.roles[u.role]}
                </Badge>
              </td>
              <td>{u.organization?.name ?? labels.noOrganization}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Card>
        <CardHeader title={labels.newUser} />
        <UserForm
          organizations={organizations.map((o) => ({ id: o.id, name: o.name }))}
          action={createUserAction}
        />
      </Card>
    </>
  );
}
