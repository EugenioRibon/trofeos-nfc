import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSessionInfo } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { OrganizationForm } from "@/components/panel/OrganizationForm";
import { requirePlatformAdmin } from "@/server/scope";
import { updateOrganizationAction } from "../../actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const org = await db.organization.findUnique({ where: { id }, select: { name: true } });
  return { title: org?.name ?? t.admin.editOrganization };
}

export default async function EditOrganizationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { scope } = await requireSessionInfo(`/admin/organizaciones/${id}`);
  requirePlatformAdmin(scope);
  const org = await db.organization.findUnique({ where: { id } });
  if (!org) notFound();
  return (
    <>
      <PageHeader
        title={org.name}
        eyebrow={t.admin.editOrganization}
        back={{ href: "/admin/organizaciones", label: t.admin.organizations }}
      />
      <Card>
        <OrganizationForm
          initial={{ name: org.name, slug: org.slug, accentColor: org.accentColor }}
          action={updateOrganizationAction.bind(null, org.id)}
          submitLabel={t.common.save}
        />
      </Card>
    </>
  );
}
