import { getSessionInfo } from "@/lib/auth/session";
import { getOwnedMediaVariant } from "@/server/media";
import { buildDeliveryResponse } from "@/server/media-delivery";
import { NotFoundError } from "@/server/errors";

type Ctx = { params: Promise<{ path: string[] }> };

/** Entrega privada de medios para el panel: exige sesión y propiedad del medio. */
async function handle(request: Request, ctx: Ctx): Promise<Response> {
  const info = await getSessionInfo();
  if (!info?.scope.organizationId) return new Response(null, { status: 401 });
  const { path } = await ctx.params;
  const [kind, id, variant] = path;
  if (kind !== "media" || !id || !variant) return new Response(null, { status: 404 });
  try {
    const target = await getOwnedMediaVariant(info.scope, id, variant);
    if (!target) return new Response(null, { status: 404 });
    return buildDeliveryResponse(request, target, { cacheControl: "private, max-age=300" });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    throw err;
  }
}

export const GET = handle;
export const HEAD = handle;
