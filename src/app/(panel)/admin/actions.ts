"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireScope } from "@/lib/auth/session";
import { formString, runAction, type ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import { createOrganization, createUser, updateOrganization } from "@/server/organizations";
import { organizationInputSchema, userInputSchema } from "@/server/schemas/organizations";

function parseOrganization(data: FormData) {
  return organizationInputSchema.parse({
    name: formString(data, "name"),
    slug: formString(data, "slug"),
    accentColor: formString(data, "accentColor") || "#B08D57",
  });
}

export async function createOrganizationAction(
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  let created = false;
  const result = await runAction(async () => {
    const scope = await requireScope();
    await createOrganization(scope, parseOrganization(data));
    created = true;
    return { ok: true, message: t.admin.orgCreated };
  });
  if (created) {
    revalidatePath("/admin/organizaciones");
    redirect("/admin/organizaciones");
  }
  return result;
}

export async function updateOrganizationAction(
  organizationId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireScope();
    await updateOrganization(scope, organizationId, parseOrganization(data));
    return { ok: true, message: t.admin.orgSaved };
  });
  if (result?.ok) revalidatePath("/admin/organizaciones");
  return result;
}

export async function createUserAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  const result = await runAction(async () => {
    const scope = await requireScope();
    const input = userInputSchema.parse({
      email: formString(data, "email"),
      name: formString(data, "name"),
      password: formString(data, "password"),
      role: formString(data, "role"),
      organizationId: formString(data, "organizationId") || undefined,
    });
    await createUser(scope, input);
    return { ok: true, message: t.admin.userCreated };
  });
  if (result?.ok) revalidatePath("/admin/usuarios");
  return result;
}
