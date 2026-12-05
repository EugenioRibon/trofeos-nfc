"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrganizationScope } from "@/lib/auth/session";
import { formString, runAction, type ActionState } from "@/lib/action-result";
import { parseAwardLines } from "@/lib/awards-batch";
import { t } from "@/lib/i18n";
import {
  createAward,
  createAwardsBatch,
  getAward,
  publishAward,
  setAwardConsent,
  softDeleteAward,
  unpublishAward,
  updateAward,
} from "@/server/awards";
import {
  completeMediaUpload,
  getMediaStatus,
  listMedia,
  reorderMedia,
  requestMediaUpload,
  retryMediaProcessing,
  softDeleteMedia,
} from "@/server/media";
import { awardFieldsSchema } from "@/server/schemas/awards";
import { mediaUploadRequestSchema } from "@/server/schemas/media";

function revalidateAward(awardId: string, eventId?: string) {
  revalidatePath(`/panel/premios/${awardId}`);
  revalidatePath(`/panel/premios/${awardId}/vista-previa`);
  if (eventId) revalidatePath(`/panel/eventos/${eventId}`);
}

function parseAwardFields(data: FormData) {
  return awardFieldsSchema.parse({
    title: formString(data, "title"),
    recipientName: formString(data, "recipientName"),
    recipientTitle: formString(data, "recipientTitle"),
    category: formString(data, "category"),
    citation: formString(data, "citation"),
    visibility: formString(data, "visibility") || "PUBLIC",
  });
}

// ---- Premios -----------------------------------------------------------------

export async function createAwardAction(
  eventId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const fields = parseAwardFields(data);
    await createAward(scope, { ...fields, eventId });
    return { ok: true };
  });
  if (result?.ok) revalidatePath(`/panel/eventos/${eventId}`);
  return result;
}

export async function createAwardsBatchAction(
  eventId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const { rows } = parseAwardLines(formString(data, "lines"));
    if (rows.length === 0) return { ok: false, message: t.awardPanel.batchEmpty };
    const parsed = rows.map((r) => awardFieldsSchema.parse({ ...r, visibility: "PUBLIC" }));
    const created = await createAwardsBatch(scope, eventId, parsed);
    return { ok: true, message: t.awardPanel.batchCreated(created.length) };
  });
  if (result?.ok) revalidatePath(`/panel/eventos/${eventId}`);
  return result;
}

export async function updateAwardAction(
  awardId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const award = await updateAward(scope, awardId, parseAwardFields(data));
    revalidateAward(award.id, award.eventId);
    return { ok: true, message: t.awardPanel.saved };
  });
  return result;
}

export async function setConsentAction(awardId: string, data: FormData): Promise<void> {
  const scope = await requireOrganizationScope();
  const award = await setAwardConsent(scope, awardId, data.get("consentGiven") === "on");
  revalidateAward(award.id, award.eventId);
}

export async function publishAwardAction(awardId: string): Promise<ActionState> {
  return runAction(async () => {
    const scope = await requireOrganizationScope();
    const award = await publishAward(scope, awardId);
    revalidateAward(award.id, award.eventId);
    return { ok: true, message: t.awardPanel.published };
  });
}

export async function unpublishAwardAction(awardId: string): Promise<ActionState> {
  return runAction(async () => {
    const scope = await requireOrganizationScope();
    const award = await unpublishAward(scope, awardId);
    revalidateAward(award.id, award.eventId);
    return { ok: true, message: t.awardPanel.unpublished };
  });
}

export async function deleteAwardAction(awardId: string): Promise<void> {
  const scope = await requireOrganizationScope();
  const award = await getAward(scope, awardId);
  await softDeleteAward(scope, awardId);
  revalidatePath(`/panel/eventos/${award.eventId}`);
  redirect(`/panel/eventos/${award.eventId}`);
}

// ---- Medios ------------------------------------------------------------------

export async function requestMediaUploadAction(input: {
  awardId: string;
  type: "VIDEO" | "PHOTO";
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}) {
  const scope = await requireOrganizationScope();
  const parsed = mediaUploadRequestSchema.parse(input);
  const { media, upload } = await requestMediaUpload(scope, parsed);
  return {
    mediaId: media.id,
    upload: { url: upload.url, method: upload.method, headers: upload.headers },
  };
}

export async function completeMediaUploadAction(mediaId: string) {
  const scope = await requireOrganizationScope();
  const media = await completeMediaUpload(scope, mediaId);
  revalidateAward(media.awardId);
  return { status: media.processingStatus };
}

export async function mediaStatusAction(mediaId: string) {
  const scope = await requireOrganizationScope();
  return getMediaStatus(scope, mediaId);
}

export async function deleteMediaAction(awardId: string, mediaId: string): Promise<void> {
  const scope = await requireOrganizationScope();
  await softDeleteMedia(scope, mediaId);
  revalidateAward(awardId);
}

export async function retryMediaAction(awardId: string, mediaId: string): Promise<void> {
  const scope = await requireOrganizationScope();
  await retryMediaProcessing(scope, mediaId);
  revalidateAward(awardId);
}

export async function moveMediaAction(
  awardId: string,
  mediaId: string,
  direction: "up" | "down",
): Promise<void> {
  const scope = await requireOrganizationScope();
  const media = await listMedia(scope, awardId);
  const ids = media.map((m) => m.id);
  const i = ids.indexOf(mediaId);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  await reorderMedia(scope, awardId, ids);
  revalidateAward(awardId);
}
