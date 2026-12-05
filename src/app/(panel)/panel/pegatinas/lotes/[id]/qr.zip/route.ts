import { getSessionInfo } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { qrZip } from "@/lib/qr";
import { NotFoundError } from "@/server/errors";
import { getBatchForPrint } from "@/server/stickers";

/** ZIP con los QR del lote en PNG y un índice CSV. */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const info = await getSessionInfo();
  if (!info?.scope.organizationId) return new Response(null, { status: 401 });
  const { id } = await ctx.params;
  const onlyAssigned = new URL(request.url).searchParams.get("solo") === "asignadas";
  try {
    const batch = await getBatchForPrint(info.scope, id);
    const stickers = batch.stickers
      .filter((s) => (onlyAssigned ? s.status === "ASSIGNED" : s.status !== "DISABLED"))
      .map((s) => ({
        code: s.code,
        awardTitle: s.award?.title,
        recipientName: s.award?.recipientName,
      }));
    const zip = await qrZip(getEnv().APP_URL, stickers);
    const name = (batch.label ?? batch.id).replace(/[^\w-]+/g, "-").toLowerCase();
    return new Response(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="qr-${name}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    throw err;
  }
}
