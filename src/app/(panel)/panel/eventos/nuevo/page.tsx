import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EventForm } from "@/components/panel/EventForm";
import { createEventAction, requestSponsorLogoUploadAction } from "../actions";

export const metadata = { title: t.event.new };

export default async function NewEventPage() {
  await requireSessionInfo("/panel/eventos/nuevo");
  return (
    <>
      <PageHeader
        title={t.event.new}
        back={{ href: "/panel/eventos", label: t.panel.backToEvents }}
      />
      <Card>
        <EventForm
          initial={{ name: "", edition: "", date: "", venue: "", sponsors: [] }}
          action={createEventAction}
          submitLabel={t.event.create}
          requestLogoUpload={requestSponsorLogoUploadAction}
        />
      </Card>
    </>
  );
}
