"use server";

import { revalidatePath } from "next/cache";
import { requireOrganizationScope } from "@/lib/auth/session";
import { formString, runAction, type ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import {
  assertLogoKeyOwned,
  requestOrganizationLogoUpload,
  updateOwnBranding,
} from "@/server/organizations";
import { organizationBrandingSchema } from "@/server/schemas/organizations";
import { logoUploadRequestSchema } from "@/server/schemas/uploads";
import { requireOrganization } from "@/server/scope";

export async function updateBrandingAction(
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireOrganizationScope();
    const input = organizationBrandingSchema.parse({
      name: formString(data, "name"),
      accentColor: formString(data, "accentColor"),
      logoKey: formString(data, "logoKey"),
    });
    if (input.logoKey) assertLogoKeyOwned(requireOrganization(scope), input.logoKey);
    await updateOwnBranding(scope, input);
    return { ok: true, message: t.org.saved };
  });
  if (result?.ok) {
    revalidatePath("/panel", "layout");
  }
  return result;
}

export async function requestOrganizationLogoUploadAction(input: {
  mimeType: string;
  sizeBytes: number;
}) {
  const scope = await requireOrganizationScope();
  const { key, upload } = await requestOrganizationLogoUpload(
    scope,
    logoUploadRequestSchema.parse(input),
  );
  return { key, upload: { url: upload.url, method: upload.method, headers: upload.headers } };
}
