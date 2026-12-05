"use server";

import { revalidatePath } from "next/cache";
import { requireOrganizationScope } from "@/lib/auth/session";
import { formString, runAction, type ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import { stickerBatchInputSchema } from "@/server/schemas/stickers";
import {
  assignSticker,
  createStickerBatch,
  disableSticker,
  enableSticker,
  unassignSticker,
} from "@/server/stickers";

const PATH = "/panel/pegatinas";

export async function createBatchAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const input = stickerBatchInputSchema.parse({
      count: Number(formString(data, "count")),
      label: formString(data, "label"),
    });
    const batch = await createStickerBatch(scope, input);
    return { ok: true, message: t.sticker.batchCreated(batch.stickers.length) };
  });
  if (result?.ok) revalidatePath(PATH);
  return result;
}

export async function assignStickerAction(
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const stickerId = formString(data, "stickerId");
    const awardId = formString(data, "awardId");
    if (!awardId) {
      await unassignSticker(scope, stickerId);
      return { ok: true, message: t.sticker.unassigned };
    }
    await assignSticker(scope, stickerId, awardId);
    return { ok: true, message: t.sticker.assigned };
  });
  if (result?.ok) revalidatePath(PATH);
  return result;
}

export async function toggleStickerAction(
  stickerId: string,
  enable: boolean,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    if (enable) await enableSticker(scope, stickerId);
    else await disableSticker(scope, stickerId);
    return { ok: true, message: enable ? t.sticker.enabled : t.sticker.disabled };
  });
  if (result?.ok) revalidatePath(PATH);
  return result;
}
