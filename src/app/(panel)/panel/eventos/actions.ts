"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationScope } from "@/lib/auth/session";
import { formString, runAction, type ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import { createEvent, updateEvent } from "@/server/events";
import { assertLogoKeyOwned, requestSponsorLogoUpload } from "@/server/organizations";
import { eventInputSchema } from "@/server/schemas/events";
import { logoUploadRequestSchema } from "@/server/schemas/uploads";
import { requireOrganization } from "@/server/scope";

function parseEventForm(data: FormData) {
  const sponsors: { id?: string; name: string; logoKey?: string; order: number }[] = [];
  for (let i = 0; i < 50; i++) {
    const name = formString(data, `sponsors[${i}].name`).trim();
    const present = data.has(`sponsors[${i}].name`);
    if (!present) break;
    if (!name) continue;
    const id = formString(data, `sponsors[${i}].id`) || undefined;
    const logoKey = formString(data, `sponsors[${i}].logoKey`) || undefined;
    sponsors.push({ id, name, logoKey, order: sponsors.length });
  }
  const date = formString(data, "date");
  return eventInputSchema.parse({
    name: formString(data, "name"),
    edition: formString(data, "edition"),
    // Mediodía UTC: la fecha no cambia de día en ninguna zona europea.
    date: date ? `${date}T12:00:00.000Z` : "",
    venue: formString(data, "venue"),
    sponsors,
  });
}

export async function createEventAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  let eventId: string | null = null;
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const input = parseEventForm(data);
    const organizationId = requireOrganization(scope);
    for (const s of input.sponsors) if (s.logoKey) assertLogoKeyOwned(organizationId, s.logoKey);
    const event = await createEvent(scope, input);
    eventId = event.id;
    return { ok: true, message: t.event.created };
  });
  if (result?.ok && eventId) {
    revalidatePath("/panel/eventos");
    redirect(`/panel/eventos/${eventId}`);
  }
  return result;
}

export async function updateEventAction(
  eventId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const input = parseEventForm(data);
    const organizationId = requireOrganization(scope);
    for (const s of input.sponsors) if (s.logoKey) assertLogoKeyOwned(organizationId, s.logoKey);
    await updateEvent(scope, eventId, input);
    return { ok: true, message: t.event.saved };
  });
  if (result?.ok) {
    revalidatePath("/panel/eventos");
    revalidatePath(`/panel/eventos/${eventId}`);
  }
  return result;
}

export async function requestSponsorLogoUploadAction(input: {
  mimeType: string;
  sizeBytes: number;
}) {
  const scope = await requireOrganizationScope();
  const parsed = logoUploadRequestSchema.parse(input);
  const { key, upload } = await requestSponsorLogoUpload(scope, parsed);
  return { key, upload: { url: upload.url, method: upload.method, headers: upload.headers } };
}
