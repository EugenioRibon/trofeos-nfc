import { buildDeliveryResponse, resolveDeliveryPath } from "@/server/media-delivery";

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: Request, ctx: Ctx): Promise<Response> {
  const { path } = await ctx.params;
  const target = await resolveDeliveryPath(path);
  if (!target) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return buildDeliveryResponse(request, target);
}

export const GET = handle;
export const HEAD = handle;
