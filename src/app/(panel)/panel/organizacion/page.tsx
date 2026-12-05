import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { logoUrl } from "@/lib/media/urls";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { BrandingForm } from "@/components/panel/BrandingForm";
import { getOwnOrganization } from "@/server/organizations";
import { requestOrganizationLogoUploadAction, updateBrandingAction } from "./actions";

export const metadata = { title: t.org.title };

export default async function OrganizationPage() {
  const { scope } = await requireSessionInfo("/panel/organizacion");
  const org = await getOwnOrganization(scope);
  return (
    <>
      <PageHeader title={t.org.title} />
      <Card>
        <CardHeader title={t.org.branding} description={t.org.brandingHint} />
        <BrandingForm
          initial={{
            name: org.name,
            accentColor: org.accentColor,
            logoKey: org.logoKey,
            logoUrl: org.logoKey
              ? `${logoUrl(org.id)}?v=${encodeURIComponent(org.logoKey.slice(-12))}`
              : null,
          }}
          action={updateBrandingAction}
          requestLogoUpload={requestOrganizationLogoUploadAction}
        />
      </Card>
    </>
  );
}
