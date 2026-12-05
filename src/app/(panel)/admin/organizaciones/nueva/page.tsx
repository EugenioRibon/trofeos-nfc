import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { OrganizationForm } from "@/components/panel/OrganizationForm";
import { createOrganizationAction } from "../../actions";

export const metadata = { title: t.admin.newOrganization };

export default async function NewOrganizationPage() {
  await requireSessionInfo("/admin/organizaciones/nueva");
  return (
    <>
      <PageHeader
        title={t.admin.newOrganization}
        back={{ href: "/admin/organizaciones", label: t.admin.organizations }}
      />
      <Card>
        <OrganizationForm
          initial={{ name: "", slug: "", accentColor: "#B08D57" }}
          action={createOrganizationAction}
          submitLabel={t.common.create}
        />
      </Card>
    </>
  );
}
