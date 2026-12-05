import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionInfo, requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { sponsorLogoUrl } from "@/lib/media/urls";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { EventForm } from "@/components/panel/EventForm";
import { NotFoundError } from "@/server/errors";
import { getEvent } from "@/server/events";
import { requestSponsorLogoUploadAction, updateEventAction } from "../../actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const info = await getSessionInfo();
  const event = info ? await getEvent(info.scope, id).catch(() => null) : null;
  return { title: event ? `${t.event.edit} · ${event.name}` : t.event.edit };
}

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { scope } = await requireSessionInfo(`/panel/eventos/${id}/editar`);
  const event = await getEvent(scope, id).catch((err) => {
    if (err instanceof NotFoundError) notFound();
    throw err;
  });
  const action = updateEventAction.bind(null, event.id);
  return (
    <>
      <PageHeader
        title={t.event.edit}
        eyebrow={event.name}
        back={{ href: `/panel/eventos/${event.id}`, label: t.panel.backToEvent }}
      />
      <Card>
        <EventForm
          initial={{
            name: event.name,
            edition: event.edition ?? "",
            date: event.date.toISOString().slice(0, 10),
            venue: event.venue ?? "",
            sponsors: event.sponsors.map((s) => ({
              id: s.id,
              name: s.name,
              logoKey: s.logoKey ?? undefined,
              logoUrl: s.logoKey ? sponsorLogoUrl(s.id) : undefined,
            })),
          }}
          action={action}
          submitLabel={t.event.save}
          requestLogoUpload={requestSponsorLogoUploadAction}
        />
      </Card>
    </>
  );
}
